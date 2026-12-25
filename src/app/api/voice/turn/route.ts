import { NextRequest, NextResponse } from 'next/server';
import { getEnvStatus, getSupabaseServerClient } from '@/lib/supabase';
import { clampScore, computeNextStreak, getOrCreatePrimaryProfile } from '@/lib/profile-service';
import { generateNextSequentialCode } from '@/lib/id-generator';
import { analyzeVoiceTurnWithGemini, synthesizeVoiceWithGemini } from '@/lib/gemini';
import { Mission, SessionMode, VoiceMessage, VoiceSession } from '@/types/app';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

export async function POST(req: NextRequest): Promise<NextResponse> {
  const env = getEnvStatus();
  if (!env.supabaseConfigured || !env.geminiConfigured) {
    return NextResponse.json(
      {
        error:
          'Environment belum lengkap. Pastikan GEMINI_API_KEY, SUPABASE_URL, dan SUPABASE_SERVICE_ROLE_KEY sudah diisi.',
        missing: env.missing,
      },
      { status: 400 }
    );
  }

  try {
    const body = (await req.json()) as {
      action?: 'start' | 'reply';
      mode?: SessionMode;
      sessionId?: string | null;
      missionId?: string | null;
      audioBase64?: string;
      audioMimeType?: string;
      textFallback?: string;
    };

    const action = body.action || 'reply';
    const mode: SessionMode =
      body.mode === 'assessment' || body.mode === 'manchester' ? body.mode : 'coaching';

    const supabase = getSupabaseServerClient();
    const profile = await getOrCreatePrimaryProfile(supabase);

    let activeMission: Mission | null = null;
    if (body.missionId) {
      const { data: missionData } = await supabase
        .from('missions')
        .select('*')
        .eq('id', body.missionId)
        .maybeSingle();
      if (missionData) {
        activeMission = missionData as Mission;
      }
    }

    let session: VoiceSession | null = null;
    if (body.sessionId) {
      const { data: existingSession } = await supabase
        .from('sessions')
        .select('*')
        .eq('id', body.sessionId)
        .maybeSingle();
      if (existingSession) {
        session = existingSession as VoiceSession;
      }
    }

    if (!session) {
      const sessionCode = await generateNextSequentialCode(supabase, 'sessions', 'SES');
      const { data: createdSession, error: sessError } = await supabase
        .from('sessions')
        .insert({
          profileid: profile.id,
          missionid: activeMission ? activeMission.id : null,
          code: sessionCode,
          mode,
          summary:
            mode === 'assessment'
              ? 'Tes Suara Awal untuk memetakan level pemahaman.'
              : activeMission
              ? 'Latihan Misi: ' + activeMission.title
              : 'Sesi Latihan Suara Adaptif',
          scoreearned: 0,
          turncount: 0,
        })
        .select('*')
        .single();

      if (sessError || !createdSession) {
        throw new Error('Gagal membuat sesi suara: ' + (sessError?.message || 'Unknown error'));
      }
      session = createdSession as VoiceSession;
    }

    const { data: historyRows } = await supabase
      .from('messages')
      .select('*')
      .eq('sessionid', session.id)
      .order('createdat', { ascending: true });

    const history = (historyRows || []) as VoiceMessage[];

    const aiResult = await analyzeVoiceTurnWithGemini({
      mode,
      profile,
      mission: activeMission,
      history,
      action,
      audioBase64: body.audioBase64,
      audioMimeType: body.audioMimeType,
      textFallback: body.textFallback,
    });

    const ttsAudio = await synthesizeVoiceWithGemini(aiResult.spokenReply);

    // Simpan pesan pengguna (jika action === 'reply') dan pesan balasan AI ke Supabase
    const messagesToInsert: Array<Record<string, unknown>> = [];
    if (action === 'reply') {
      messagesToInsert.push({
        sessionid: session.id,
        speaker: 'user',
        transcript: aiResult.userTranscript || '(Suara pengguna)',
        correction: aiResult.correction || '',
        indonesianhint: '',
      });
    }

    messagesToInsert.push({
      sessionid: session.id,
      speaker: 'ai',
      transcript: aiResult.spokenReply,
      correction: aiResult.correction || '',
      indonesianhint: aiResult.indonesianPart || '',
    });

    const { data: savedMessages, error: msgError } = await supabase
      .from('messages')
      .insert(messagesToInsert)
      .select('*');

    if (msgError) {
      throw new Error('Gagal menyimpan log percakapan: ' + msgError.message);
    }

    // Perbarui skor & profil pembelajar
    const streakInfo = computeNextStreak(profile);
    const deltaVocab = action === 'reply' ? aiResult.scoreUpdates.vocabDelta : 0;
    const deltaPron = action === 'reply' ? aiResult.scoreUpdates.pronunciationDelta : 0;
    const deltaList = action === 'reply' ? aiResult.scoreUpdates.listeningDelta : 0;
    const deltaFlu = action === 'reply' ? aiResult.scoreUpdates.fluencyDelta : 0;

    const profileUpdates: Record<string, unknown> = {
      vocabscore: clampScore(profile.vocabscore + deltaVocab),
      pronunciationscore: clampScore(profile.pronunciationscore + deltaPron),
      listeningscore: clampScore(profile.listeningscore + deltaList),
      fluencyscore: clampScore(profile.fluencyscore + deltaFlu),
      streakdays: streakInfo.streakdays,
      lastactivedate: streakInfo.lastactivedate,
      updatedat: new Date().toISOString(),
    };

    if (aiResult.assessedLevel) {
      profileUpdates.level = aiResult.assessedLevel;
    }
    if (aiResult.focusNoteUpdate) {
      profileUpdates.focusnote = aiResult.focusNoteUpdate;
    }
    if (mode === 'assessment' && aiResult.assessmentCompleted) {
      profileUpdates.assessmentdone = true;
    }

    const { data: updatedProfile } = await supabase
      .from('profiles')
      .update(profileUpdates)
      .eq('id', profile.id)
      .select('*')
      .single();

    // Perbarui progres sesi
    const totalDelta = Math.max(0, deltaVocab + deltaPron + deltaList + deltaFlu);
    const nextTurnCount = session.turncount + (action === 'reply' ? 1 : 0);
    await supabase
      .from('sessions')
      .update({
        turncount: nextTurnCount,
        scoreearned: session.scoreearned + totalDelta,
        summary: aiResult.focusNoteUpdate || session.summary,
      })
      .eq('id', session.id);

    // Perbarui progres misi aktif jika ada
    let updatedMission: Mission | null = activeMission;
    if (activeMission && action === 'reply' && aiResult.missionProgressDelta) {
      const nextProgress = Math.min(100, activeMission.progresspct + Math.max(0, aiResult.missionProgressDelta));
      const nextStatus = nextProgress >= 100 ? 'completed' : 'inprogress';
      const { data: missionUpd } = await supabase
        .from('missions')
        .update({
          progresspct: nextProgress,
          status: nextStatus,
        })
        .eq('id', activeMission.id)
        .select('*')
        .single();
      if (missionUpd) {
        updatedMission = missionUpd as Mission;
      }
    }

    // Buat misi adaptif baru jika AI merekomendasikan (mis. setelah asesmen awal)
    const createdMissions: Mission[] = [];
    if (aiResult.newMissions && aiResult.newMissions.length > 0) {
      for (const item of aiResult.newMissions) {
        if (!item.title) continue;
        const misCode = await generateNextSequentialCode(supabase, 'missions', 'MIS');
        const { data: mCreated } = await supabase
          .from('missions')
          .insert({
            profileid: profile.id,
            code: misCode,
            title: item.title,
            topic: item.topic || 'Adaptive Path',
            targetlevel: item.targetlevel || aiResult.assessedLevel || profile.level,
            aireason: item.aireason || 'Direkomendasikan AI Mentor',
            status: createdMissions.length === 0 ? 'inprogress' : 'pending',
            progresspct: 0,
          })
          .select('*')
          .single();
        if (mCreated) {
          createdMissions.push(mCreated as Mission);
        }
      }
    }

    // Catat kosakata baru & koreksi pengucapan secara otomatis (hindari duplikasi kata persis)
    const addedVocabs = [];
    if (aiResult.newVocabularies && aiResult.newVocabularies.length > 0) {
      for (const v of aiResult.newVocabularies) {
        if (!v.word) continue;
        const cleanWord = v.word.trim();
        const { data: dupCheck } = await supabase
          .from('vocabularies')
          .select('id')
          .eq('profileid', profile.id)
          .ilike('word', cleanWord)
          .maybeSingle();

        if (!dupCheck) {
          const vocCode = await generateNextSequentialCode(supabase, 'vocabularies', 'VOC');
          const { data: vocCreated } = await supabase
            .from('vocabularies')
            .insert({
              profileid: profile.id,
              code: vocCode,
              word: cleanWord,
              phonetic: v.phonetic || '',
              meaning: v.meaning || '',
              example: v.example || '',
              mistakenote: v.mistakenote || '',
              mastered: false,
            })
            .select('*')
            .single();
          if (vocCreated) {
            addedVocabs.push(vocCreated);
          }
        }
      }
    }

    return NextResponse.json({
      sessionId: session.id,
      sessionCode: session.code,
      ai: aiResult,
      audioBase64: ttsAudio?.audioBase64 || null,
      audioMimeType: ttsAudio?.mimeType || null,
      messages: savedMessages || [],
      profile: updatedProfile || profile,
      mission: updatedMission,
      createdMissions,
      addedVocabs,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Gagal memproses sesi suara';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
