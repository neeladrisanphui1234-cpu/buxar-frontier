import React, { useEffect, useState } from 'react';
import {
  CheckSquare,
  Download,
  ExternalLink,
  Film,
  Image as ImageIcon,
  Music,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Upload,
  Volume2,
  X,
} from 'lucide-react';
import { User } from 'firebase/auth';
import {
  FieldDossierNote,
  GeneratedMediaItem,
  GroundingSource,
  HudSnapshot,
} from '../types/game';
import {
  createGoogleTask,
  deleteGoogleTask,
  fetchGoogleTaskLists,
  fetchGoogleTasks,
  getWorkspaceAccessToken,
  googleWorkspaceSignIn,
  GoogleTaskItem,
  GoogleTaskList,
  initWorkspaceAuth,
  logoutWorkspace,
  tryFetchKeepNotes,
  updateGoogleTaskStatus,
} from '../services/firebaseWorkspace';

interface StudioDrawerProps {
  open: boolean;
  onClose: () => void;
  hud: HudSnapshot;
  dossiers: FieldDossierNote[];
  onSaveDossier: (note: FieldDossierNote) => void;
  onDeleteDossier: (id: string) => void;
  onPlayMissionMusic: (audioUrl: string | null) => void;
  activeMissionMusicUrl: string | null;
}

type TabId = 'intel' | 'visuals' | 'video' | 'music' | 'workspace';

const ASPECT_RATIOS = ['1:1', '2:3', '3:2', '3:4', '4:3', '9:16', '16:9', '21:9'] as const;
const IMAGE_SIZES = ['1K', '2K', '4K'] as const;

export const StudioDrawer: React.FC<StudioDrawerProps> = ({
  open,
  onClose,
  hud,
  dossiers,
  onSaveDossier,
  onDeleteDossier,
  onPlayMissionMusic,
  activeMissionMusicUrl,
}) => {
  const [activeTab, setActiveTab] = useState<TabId>('intel');

  // --- Intel & Search Grounding State ---
  const [intelMode, setIntelMode] = useState<'search' | 'fast' | 'tactical' | 'deep'>('search');
  const [intelPrompt, setIntelPrompt] = useState(
    'Analyze my current Karmanasha Canal checkpoint situation and recommend next stealth or sabotage moves.'
  );
  const [intelLoading, setIntelLoading] = useState(false);
  const [intelResult, setIntelResult] = useState<{
    model: string;
    text: string;
    sources: GroundingSource[];
  } | null>(null);
  const [intelError, setIntelError] = useState<string | null>(null);

  // --- Visual Lab (Nano Banana 3) State ---
  const [imgPrompt, setImgPrompt] = useState(
    'Golden-hour monsoon mist over an Indian river canal checkpoint, wet asphalt, tall riverine grass, corrugated guardhouse, documentary grit.'
  );
  const [imgRatio, setImgRatio] = useState<(typeof ASPECT_RATIOS)[number]>('16:9');
  const [imgSize, setImgSize] = useState<(typeof IMAGE_SIZES)[number]>('1K');
  const [imgSourceData, setImgSourceData] = useState<{ data: string; mimeType: string; name: string } | null>(null);
  const [imgLoading, setImgLoading] = useState(false);
  const [imgError, setImgError] = useState<string | null>(null);
  const [generatedImages, setGeneratedImages] = useState<GeneratedMediaItem[]>([]);

  // --- Video Motion (Omni Flash) State ---
  const [vidPrompt, setVidPrompt] = useState(
    'Slow reconnaissance drone pan through golden-hour monsoon mist above a misty canal checkpoint and tall river grass.'
  );
  const [vidRatio, setVidRatio] = useState<'16:9' | '9:16'>('16:9');
  const [vidSourceImage, setVidSourceImage] = useState<{ data: string; mimeType: string; label: string } | null>(null);
  const [vidLoading, setVidLoading] = useState(false);
  const [vidError, setVidError] = useState<string | null>(null);
  const [generatedVideos, setGeneratedVideos] = useState<GeneratedMediaItem[]>([]);

  // --- Audio & Music (Lyria) State ---
  const [musPrompt, setMusPrompt] = useState(
    'Tense atmospheric stealth underscore with monsoon rain texture, low bansuri flute drone, subtle tabla pulse, gritty frontier suspense.'
  );
  const [musType, setMusType] = useState<'clip' | 'pro'>('clip');
  const [musLoading, setMusLoading] = useState(false);
  const [musError, setMusError] = useState<string | null>(null);
  const [generatedTracks, setGeneratedTracks] = useState<GeneratedMediaItem[]>([]);

  // --- Google Workspace (Tasks & Keep/Dossiers) State ---
  const [wsUser, setWsUser] = useState<User | null>(null);
  const [wsToken, setWsToken] = useState<string | null>(null);
  const [wsSigningIn, setWsSigningIn] = useState(false);
  const [wsError, setWsError] = useState<string | null>(null);
  const [taskLists, setTaskLists] = useState<GoogleTaskList[]>([]);
  const [selectedListId, setSelectedListId] = useState<string>('');
  const [tasks, setTasks] = useState<GoogleTaskItem[]>([]);
  const [tasksLoading, setTasksLoading] = useState(false);
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [keepSupported, setKeepSupported] = useState<boolean | null>(null);

  // Local/Keep Dossier editor
  const [noteTitle, setNoteTitle] = useState('');
  const [noteCategory, setNoteCategory] = useState<FieldDossierNote['category']>('Intel');
  const [noteBody, setNoteBody] = useState('');

  // Mandatory Confirmation Dialog for any Workspace/Dossier mutating/destructive action
  const [pendingConfirm, setPendingConfirm] = useState<{
    title: string;
    description: string;
    confirmLabel: string;
    onConfirm: () => Promise<void> | void;
  } | null>(null);

  useEffect(() => {
    const unsub = initWorkspaceAuth(
      (user, token) => {
        setWsUser(user);
        setWsToken(token);
      },
      () => {
        setWsUser(null);
        setWsToken(null);
      }
    );
    return () => unsub();
  }, []);

  const loadWorkspaceData = async (token: string) => {
    setTasksLoading(true);
    setWsError(null);
    try {
      const lists = await fetchGoogleTaskLists(token);
      setTaskLists(lists);
      const firstId = selectedListId || lists[0]?.id || '@default';
      setSelectedListId(firstId);
      const items = await fetchGoogleTasks(token, firstId);
      setTasks(items);
      const keepProbe = await tryFetchKeepNotes(token);
      setKeepSupported(keepProbe.supported);
    } catch (err) {
      setWsError(err instanceof Error ? err.message : 'Failed to load Google Tasks.');
    } finally {
      setTasksLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setWsSigningIn(true);
    setWsError(null);
    try {
      const res = await googleWorkspaceSignIn();
      if (res) {
        setWsUser(res.user);
        setWsToken(res.accessToken);
        await loadWorkspaceData(res.accessToken);
      }
    } catch (err) {
      setWsError(err instanceof Error ? err.message : 'Google Sign-In failed.');
    } finally {
      setWsSigningIn(false);
    }
  };

  const handleGoogleSignOut = async () => {
    await logoutWorkspace();
    setWsUser(null);
    setWsToken(null);
    setTaskLists([]);
    setTasks([]);
  };

  const handleSelectTaskList = async (listId: string) => {
    setSelectedListId(listId);
    const token = wsToken || getWorkspaceAccessToken();
    if (!token) return;
    setTasksLoading(true);
    try {
      const items = await fetchGoogleTasks(token, listId);
      setTasks(items);
    } catch (err) {
      setWsError(err instanceof Error ? err.message : 'Failed to load tasks.');
    } finally {
      setTasksLoading(false);
    }
  };

  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    const token = wsToken || getWorkspaceAccessToken();
    if (!token || !newTaskTitle.trim()) return;
    try {
      const created = await createGoogleTask(
        token,
        selectedListId || '@default',
        newTaskTitle.trim(),
        `Synced from Buxar Frontier (Tier ${hud.escalationTier}, Trust ${hud.villagerTrust >= 0 ? '+' : ''}${hud.villagerTrust})`
      );
      setTasks((prev) => [created, ...prev]);
      setNewTaskTitle('');
    } catch (err) {
      setWsError(err instanceof Error ? err.message : 'Could not create task.');
    }
  };

  const requestToggleTask = (task: GoogleTaskItem) => {
    const nextCompleted = task.status !== 'completed';
    setPendingConfirm({
      title: nextCompleted ? 'Mark Google Task Complete?' : 'Reopen Google Task?',
      description: `Update "${task.title}" in your Google Tasks list to ${nextCompleted ? 'Completed' : 'Needs Action'}.`,
      confirmLabel: nextCompleted ? 'Complete Task' : 'Reopen Task',
      onConfirm: async () => {
        const token = wsToken || getWorkspaceAccessToken();
        if (!token) return;
        const updated = await updateGoogleTaskStatus(token, selectedListId || '@default', task, nextCompleted);
        setTasks((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
      },
    });
  };

  const requestDeleteTask = (task: GoogleTaskItem) => {
    setPendingConfirm({
      title: 'Delete Google Task?',
      description: `Permanently delete "${task.title}" from your Google Tasks list. This cannot be undone.`,
      confirmLabel: 'Delete Task',
      onConfirm: async () => {
        const token = wsToken || getWorkspaceAccessToken();
        if (!token) return;
        await deleteGoogleTask(token, selectedListId || '@default', task.id);
        setTasks((prev) => prev.filter((t) => t.id !== task.id));
      },
    });
  };

  const handleRunIntel = async () => {
    if (!intelPrompt.trim()) return;
    setIntelLoading(true);
    setIntelError(null);
    try {
      const res = await fetch('/api/gemini/intel', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: intelPrompt,
          mode: intelMode,
          gameContext: {
            hp: hud.hp,
            stealthStatus: hud.stealthStatus,
            escalationTier: hud.escalationTier,
            alarmCut: hud.alarmCut,
            truckSabotaged: hud.truckSabotaged,
            aliveGuards: hud.aliveGuards,
            rocks: hud.rocks,
            suppressedDarts: hud.suppressedDarts,
            ammo: hud.ammo,
            villagerTrust: hud.villagerTrust,
          },
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Intel request failed.');
      setIntelResult(data);
    } catch (err) {
      setIntelError(err instanceof Error ? err.message : 'Request failed.');
    } finally {
      setIntelLoading(false);
    }
  };

  const handleGenerateImage = async () => {
    if (!imgPrompt.trim()) return;
    setImgLoading(true);
    setImgError(null);
    try {
      const res = await fetch('/api/gemini/image', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: imgPrompt,
          aspectRatio: imgRatio,
          imageSize: imgSize,
          sourceImageBase64: imgSourceData?.data,
          sourceMimeType: imgSourceData?.mimeType,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Image generation failed.');
      setGeneratedImages((prev) => [
        {
          id: `img-${Date.now()}`,
          kind: 'image',
          prompt: imgPrompt,
          url: data.imageUrl,
          meta: `${data.aspectRatio} · ${data.imageSize}`,
          createdAt: new Date().toLocaleTimeString(),
        },
        ...prev,
      ]);
    } catch (err) {
      setImgError(err instanceof Error ? err.message : 'Image generation failed.');
    } finally {
      setImgLoading(false);
    }
  };

  const handleGenerateVideo = async () => {
    if (!vidPrompt.trim()) return;
    setVidLoading(true);
    setVidError(null);
    try {
      const res = await fetch('/api/gemini/video', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: vidPrompt,
          aspectRatio: vidRatio,
          sourceImageBase64: vidSourceImage?.data,
          sourceMimeType: vidSourceImage?.mimeType,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Video generation failed.');
      setGeneratedVideos((prev) => [
        {
          id: `vid-${Date.now()}`,
          kind: 'video',
          prompt: vidPrompt,
          url: data.videoUrl,
          meta: `${data.aspectRatio} · 720p`,
          createdAt: new Date().toLocaleTimeString(),
        },
        ...prev,
      ]);
    } catch (err) {
      setVidError(err instanceof Error ? err.message : 'Video generation failed.');
    } finally {
      setVidLoading(false);
    }
  };

  const handleGenerateMusic = async () => {
    if (!musPrompt.trim()) return;
    setMusLoading(true);
    setMusError(null);
    try {
      const res = await fetch('/api/gemini/music', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: musPrompt,
          trackType: musType,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Music generation failed.');
      setGeneratedTracks((prev) => [
        {
          id: `mus-${Date.now()}`,
          kind: 'music',
          prompt: musPrompt,
          url: data.audioDataUrl,
          meta: musType === 'pro' ? 'Lyria Pro · Full Track' : 'Lyria Clip · 30s',
          lyrics: data.lyrics,
          createdAt: new Date().toLocaleTimeString(),
        },
        ...prev,
      ]);
    } catch (err) {
      setMusError(err instanceof Error ? err.message : 'Music generation failed.');
    } finally {
      setMusLoading(false);
    }
  };

  const readFileAsBase64 = (
    file: File,
    onDone: (payload: { data: string; mimeType: string; name: string }) => void
  ) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const base64 = result.split(',')[1] || '';
      onDone({ data: base64, mimeType: file.type || 'image/png', name: file.name });
    };
    reader.readAsDataURL(file);
  };

  if (!open) return null;

  return (
    <aside
      className="fixed inset-y-0 right-0 z-40 flex w-full max-w-[540px] flex-col border-l border-[#2c3a30] bg-[#101612] text-[#e6ece7] shadow-2xl"
      aria-label="Field Ops and AI Studio Drawer"
    >
      {/* Header */}
      <div className="flex items-center justify-between border-b border-[#253229] px-4 py-3">
        <div>
          <h2 className="font-display text-lg font-semibold tracking-wide text-[#e5a93c]">
            Field Ops & Studio
          </h2>
          <p className="text-xs text-[#93a698]">
            Karmanasha Sector · Escalation Tier {hud.escalationTier} · Trust{' '}
            <span className="font-mono-tabular">
              {hud.villagerTrust >= 0 ? `+${hud.villagerTrust}` : hud.villagerTrust}
            </span>
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-[#2c3a30] bg-[#17201a] text-[#cdd8cf] hover:border-[#e5a93c] hover:text-white"
          aria-label="Close Studio Drawer"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Tab Bar */}
      <div className="flex gap-1 overflow-x-auto border-b border-[#253229] px-3 py-2">
        {(
          [
            { id: 'intel', label: 'Intel & Search', Icon: Search },
            { id: 'visuals', label: 'Visual Lab', Icon: ImageIcon },
            { id: 'video', label: 'Video Motion', Icon: Film },
            { id: 'music', label: 'Music', Icon: Music },
            { id: 'workspace', label: 'Keep & Tasks', Icon: CheckSquare },
          ] as const
        ).map(({ id, label, Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setActiveTab(id)}
            className={`flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-md px-3 text-xs font-semibold whitespace-nowrap transition-colors ${
              activeTab === id
                ? 'bg-[#e5a93c] text-[#141108]'
                : 'bg-[#17201a] text-[#b4c2b7] hover:bg-[#1f2b23] hover:text-white'
            }`}
          >
            <Icon className="h-3.5 w-3.5" />
            {label}
          </button>
        ))}
      </div>

      {/* Body */}
      <div className="studio-scroll flex-1 space-y-4 overflow-y-auto p-4">
        {/* TAB 1: INTEL & SEARCH GROUNDING */}
        {activeTab === 'intel' && (
          <div className="space-y-4">
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { id: 'search', label: 'Search Intel' },
                  { id: 'fast', label: 'Fast Radio' },
                  { id: 'tactical', label: 'Tactical AI' },
                  { id: 'deep', label: 'Deep Design' },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setIntelMode(m.id)}
                  className={`min-h-[38px] rounded-md border px-3 text-xs font-medium transition-colors ${
                    intelMode === m.id
                      ? 'border-[#e5a93c] bg-[#302714] text-[#ffe2a3]'
                      : 'border-[#2b382f] bg-[#161e19] text-[#b5c4b8] hover:text-white'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap gap-1.5 text-xs">
              <button
                type="button"
                onClick={() =>
                  setIntelPrompt(
                    'Search real geography of Buxar, Karmanasha river, and Bihar-UP borderlands to inspire checkpoint environmental storytelling.'
                  )
                }
                className="rounded border border-[#2b382f] bg-[#161e19] px-2.5 py-1.5 text-[#a7b9ac] hover:border-[#4fb36d] hover:text-white"
              >
                Buxar Geography
              </button>
              <button
                type="button"
                onClick={() =>
                  setIntelPrompt(
                    'Write an in-world intercepted radio log between the injured journalist and the NGO clinic near Karmanasha canal.'
                  )
                }
                className="rounded border border-[#2b382f] bg-[#161e19] px-2.5 py-1.5 text-[#a7b9ac] hover:border-[#4fb36d] hover:text-white"
              >
                Clinic Radio Log
              </button>
            </div>

            <textarea
              rows={3}
              value={intelPrompt}
              onChange={(e) => setIntelPrompt(e.target.value)}
              placeholder="Ask for tactical advice, Google Search regional research, or narrative lore..."
              className="w-full rounded-lg border border-[#2c3a30] bg-[#151d18] p-3 text-sm text-[#e6ece7] placeholder:text-[#6f8274] focus:border-[#e5a93c] focus:outline-none"
            />

            <button
              type="button"
              onClick={handleRunIntel}
              disabled={intelLoading}
              className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-[#e5a93c] px-4 text-sm font-bold text-[#141108] hover:bg-[#f0b94f] disabled:opacity-60"
            >
              <Sparkles className="h-4 w-4" />
              {intelLoading ? 'Querying Gemini...' : 'Run Intelligence Query'}
            </button>

            {intelError && (
              <div className="rounded-lg border border-[#732d27] bg-[#2a1514] p-3 text-xs text-[#ffb3ab]">
                {intelError}
              </div>
            )}

            {intelResult && (
              <div className="space-y-3 rounded-lg border border-[#2c3a30] bg-[#151d18] p-3.5">
                <div className="flex items-center justify-between text-xs text-[#93a698]">
                  <span>Response · {intelResult.model}</span>
                  <button
                    type="button"
                    onClick={() => {
                      onSaveDossier({
                        id: `dos-${Date.now()}`,
                        title: intelPrompt.slice(0, 48),
                        category: 'Intel',
                        body: intelResult.text,
                        updatedAt: new Date().toLocaleString(),
                      });
                      setActiveTab('workspace');
                    }}
                    className="font-semibold text-[#e5a93c] hover:underline"
                  >
                    Save to Dossier
                  </button>
                </div>
                <div className="whitespace-pre-wrap text-sm leading-relaxed text-[#dbe5dd]">
                  {intelResult.text}
                </div>
                {intelResult.sources.length > 0 && (
                  <div className="border-t border-[#26322a] pt-2.5">
                    <p className="mb-1.5 text-xs font-semibold text-[#93a698]">Search Sources</p>
                    <div className="space-y-1">
                      {intelResult.sources.map((s, idx) => (
                        <a
                          key={`${s.uri}-${idx}`}
                          href={s.uri}
                          target="_blank"
                          rel="noreferrer"
                          className="flex items-center gap-1.5 text-xs text-[#58b8c9] hover:underline"
                        >
                          <ExternalLink className="h-3 w-3 shrink-0" />
                          <span className="truncate">{s.title}</span>
                        </a>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* TAB 2: VISUAL LAB (NANO BANANA 3) */}
        {activeTab === 'visuals' && (
          <div className="space-y-4">
            <p className="text-xs text-[#93a698]">
              Create or edit concept art and dossiers with resolution (1K–4K) and aspect-ratio controls.
            </p>
            <textarea
              rows={3}
              value={imgPrompt}
              onChange={(e) => setImgPrompt(e.target.value)}
              placeholder="Describe scene, lighting, character, or edit instruction..."
              className="w-full rounded-lg border border-[#2c3a30] bg-[#151d18] p-3 text-sm text-[#e6ece7] placeholder:text-[#6f8274] focus:border-[#e5a93c] focus:outline-none"
            />

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-[#93a698]">Aspect Ratio</label>
                <select
                  value={imgRatio}
                  onChange={(e) => setImgRatio(e.target.value as (typeof ASPECT_RATIOS)[number])}
                  className="min-h-[42px] w-full rounded-lg border border-[#2c3a30] bg-[#151d18] px-2.5 text-xs text-white"
                >
                  {ASPECT_RATIOS.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#93a698]">Resolution</label>
                <div className="grid grid-cols-3 gap-1">
                  {IMAGE_SIZES.map((sz) => (
                    <button
                      key={sz}
                      type="button"
                      onClick={() => setImgSize(sz)}
                      className={`min-h-[42px] rounded-md border text-xs font-semibold ${
                        imgSize === sz
                          ? 'border-[#e5a93c] bg-[#302714] text-[#ffe2a3]'
                          : 'border-[#2c3a30] bg-[#151d18] text-[#b4c2b7]'
                      }`}
                    >
                      {sz}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 rounded-lg border border-[#26322a] bg-[#141c17] p-2.5">
              <label className="flex min-h-[38px] cursor-pointer items-center gap-2 text-xs text-[#c7d3c9] hover:text-white">
                <Upload className="h-4 w-4 text-[#e5a93c]" />
                <span>{imgSourceData ? `Editing: ${imgSourceData.name}` : 'Optional: Upload image to edit'}</span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) readFileAsBase64(f, setImgSourceData);
                  }}
                />
              </label>
              {imgSourceData && (
                <button
                  type="button"
                  onClick={() => setImgSourceData(null)}
                  className="text-xs text-[#d94a3d] hover:underline"
                >
                  Clear
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={handleGenerateImage}
              disabled={imgLoading}
              className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-[#e5a93c] px-4 text-sm font-bold text-[#141108] hover:bg-[#f0b94f] disabled:opacity-60"
            >
              <ImageIcon className="h-4 w-4" />
              {imgLoading ? 'Rendering Artwork...' : imgSourceData ? 'Edit Image' : 'Generate Image'}
            </button>

            {imgError && (
              <div className="rounded-lg border border-[#732d27] bg-[#2a1514] p-3 text-xs text-[#ffb3ab]">
                {imgError}
              </div>
            )}

            <div className="space-y-3">
              {generatedImages.map((item) => (
                <div key={item.id} className="overflow-hidden rounded-lg border border-[#2c3a30] bg-[#151d18]">
                  <img
                    src={item.url}
                    alt={item.prompt}
                    referrerPolicy="no-referrer"
                    className="max-h-72 w-full object-contain bg-black/40"
                  />
                  <div className="flex items-center justify-between gap-2 p-2.5 text-xs">
                    <span className="text-[#93a698]">{item.meta}</span>
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => {
                          const base64 = item.url.split(',')[1] || '';
                          const mime = item.url.match(/^data:([^;]+);/)?.[1] || 'image/png';
                          setVidSourceImage({ data: base64, mimeType: mime, label: `Visual (${item.createdAt})` });
                          setActiveTab('video');
                        }}
                        className="font-semibold text-[#58b8c9] hover:underline"
                      >
                        Animate to Video
                      </button>
                      <a
                        href={item.url}
                        download={`buxar-frontier-${item.id}.png`}
                        className="inline-flex items-center gap-1 font-semibold text-[#e5a93c] hover:underline"
                      >
                        <Download className="h-3.5 w-3.5" />
                        Save
                      </a>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB 3: VIDEO MOTION (OMNI FLASH) */}
        {activeTab === 'video' && (
          <div className="space-y-4">
            <p className="text-xs text-[#93a698]">
              Generate cutscene clips from text or animate an uploaded/generated image into 16:9 or 9:16 video.
            </p>
            <textarea
              rows={3}
              value={vidPrompt}
              onChange={(e) => setVidPrompt(e.target.value)}
              placeholder="Describe camera motion and monsoon frontier atmosphere..."
              className="w-full rounded-lg border border-[#2c3a30] bg-[#151d18] p-3 text-sm text-[#e6ece7] placeholder:text-[#6f8274] focus:border-[#e5a93c] focus:outline-none"
            />

            <div className="grid grid-cols-2 gap-2">
              {(['16:9', '9:16'] as const).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setVidRatio(r)}
                  className={`min-h-[42px] rounded-md border text-xs font-semibold ${
                    vidRatio === r
                      ? 'border-[#e5a93c] bg-[#302714] text-[#ffe2a3]'
                      : 'border-[#2c3a30] bg-[#151d18] text-[#b4c2b7]'
                  }`}
                >
                  {r === '16:9' ? '16:9 Landscape' : '9:16 Portrait'}
                </button>
              ))}
            </div>

            <div className="flex items-center justify-between gap-2 rounded-lg border border-[#26322a] bg-[#141c17] p-2.5">
              <label className="flex min-h-[38px] cursor-pointer items-center gap-2 text-xs text-[#c7d3c9] hover:text-white">
                <Upload className="h-4 w-4 text-[#e5a93c]" />
                <span>{vidSourceImage ? `Frame: ${vidSourceImage.label}` : 'Optional: Upload photo to animate'}</span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) {
                      readFileAsBase64(f, (res) =>
                        setVidSourceImage({ data: res.data, mimeType: res.mimeType, label: res.name })
                      );
                    }
                  }}
                />
              </label>
              {vidSourceImage && (
                <button
                  type="button"
                  onClick={() => setVidSourceImage(null)}
                  className="text-xs text-[#d94a3d] hover:underline"
                >
                  Clear
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={handleGenerateVideo}
              disabled={vidLoading}
              className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-[#e5a93c] px-4 text-sm font-bold text-[#141108] hover:bg-[#f0b94f] disabled:opacity-60"
            >
              <Film className="h-4 w-4" />
              {vidLoading ? 'Generating Video (may take ~1-2 min)...' : vidSourceImage ? 'Animate Image' : 'Generate Video'}
            </button>

            {vidError && (
              <div className="rounded-lg border border-[#732d27] bg-[#2a1514] p-3 text-xs text-[#ffb3ab]">
                {vidError}
              </div>
            )}

            <div className="space-y-3">
              {generatedVideos.map((v) => (
                <div key={v.id} className="overflow-hidden rounded-lg border border-[#2c3a30] bg-[#151d18]">
                  <video src={v.url} controls playsInline className="max-h-72 w-full bg-black" />
                  <div className="flex items-center justify-between p-2.5 text-xs text-[#93a698]">
                    <span>{v.meta}</span>
                    <a href={v.url} download={`buxar-clip-${v.id}.mp4`} className="font-semibold text-[#e5a93c] hover:underline">
                      Download MP4
                    </a>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB 4: ADAPTIVE MUSIC (LYRIA) */}
        {activeTab === 'music' && (
          <div className="space-y-4">
            <p className="text-xs text-[#93a698]">
              Compose stealth stems (30s clip) or full frontier scores, and route any track as ambient in-game audio.
            </p>
            <textarea
              rows={3}
              value={musPrompt}
              onChange={(e) => setMusPrompt(e.target.value)}
              placeholder="Describe instrumentation, mood, and tempo..."
              className="w-full rounded-lg border border-[#2c3a30] bg-[#151d18] p-3 text-sm text-[#e6ece7] placeholder:text-[#6f8274] focus:border-[#e5a93c] focus:outline-none"
            />

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setMusType('clip')}
                className={`min-h-[42px] rounded-md border text-xs font-semibold ${
                  musType === 'clip'
                    ? 'border-[#e5a93c] bg-[#302714] text-[#ffe2a3]'
                    : 'border-[#2c3a30] bg-[#151d18] text-[#b4c2b7]'
                }`}
              >
                30s Loop (Lyria Clip)
              </button>
              <button
                type="button"
                onClick={() => setMusType('pro')}
                className={`min-h-[42px] rounded-md border text-xs font-semibold ${
                  musType === 'pro'
                    ? 'border-[#e5a93c] bg-[#302714] text-[#ffe2a3]'
                    : 'border-[#2c3a30] bg-[#151d18] text-[#b4c2b7]'
                }`}
              >
                Full Track (Lyria Pro)
              </button>
            </div>

            <button
              type="button"
              onClick={handleGenerateMusic}
              disabled={musLoading}
              className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-[#e5a93c] px-4 text-sm font-bold text-[#141108] hover:bg-[#f0b94f] disabled:opacity-60"
            >
              <Music className="h-4 w-4" />
              {musLoading ? 'Composing Soundtrack...' : 'Compose Track'}
            </button>

            {musError && (
              <div className="rounded-lg border border-[#732d27] bg-[#2a1514] p-3 text-xs text-[#ffb3ab]">
                {musError}
              </div>
            )}

            <div className="space-y-3">
              {generatedTracks.map((tr) => {
                const isMissionAudio = activeMissionMusicUrl === tr.url;
                return (
                  <div key={tr.id} className="space-y-2 rounded-lg border border-[#2c3a30] bg-[#151d18] p-3">
                    <div className="flex items-center justify-between text-xs text-[#93a698]">
                      <span>{tr.meta}</span>
                      <button
                        type="button"
                        onClick={() => onPlayMissionMusic(isMissionAudio ? null : tr.url)}
                        className={`inline-flex items-center gap-1 font-semibold ${
                          isMissionAudio ? 'text-[#4fb36d]' : 'text-[#e5a93c] hover:underline'
                        }`}
                      >
                        <Volume2 className="h-3.5 w-3.5" />
                        {isMissionAudio ? 'Playing in Mission' : 'Use as Mission Music'}
                      </button>
                    </div>
                    <audio src={tr.url} controls className="w-full" />
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* TAB 5: GOOGLE TASKS & FIELD DOSSIERS (KEEP-COMPATIBLE) */}
        {activeTab === 'workspace' && (
          <div className="space-y-5">
            {/* Google Sign-In & Tasks Sync */}
            <div className="space-y-3 rounded-lg border border-[#2c3a30] bg-[#151d18] p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold text-white">Google Tasks Mission & Dev Sync</h3>
                  <p className="text-xs text-[#93a698]">
                    {wsUser ? `Signed in as ${wsUser.email}` : 'Connect Google to sync mission objectives and dev milestones.'}
                  </p>
                </div>
                {wsUser && wsToken ? (
                  <button
                    type="button"
                    onClick={handleGoogleSignOut}
                    className="min-h-[38px] rounded border border-[#3a4a3f] px-3 text-xs font-medium text-[#cdd8cf] hover:text-white"
                  >
                    Sign Out
                  </button>
                ) : (
                  <button
                    type="button"
                    className="gsi-material-button"
                    onClick={handleGoogleSignIn}
                    disabled={wsSigningIn}
                  >
                    <div className="gsi-material-button-state" />
                    <div className="gsi-material-button-content-wrapper">
                      <div className="gsi-material-button-icon">
                        <svg viewBox="0 0 48 48" style={{ display: 'block' }}>
                          <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
                          <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
                          <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
                          <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
                        </svg>
                      </div>
                      <span className="gsi-material-button-contents">
                        {wsSigningIn ? 'Signing in...' : 'Sign in with Google'}
                      </span>
                    </div>
                  </button>
                )}
              </div>

              {wsError && (
                <div className="rounded border border-[#732d27] bg-[#2a1514] p-2.5 text-xs text-[#ffb3ab]">
                  {wsError}
                </div>
              )}

              {wsToken && (
                <div className="space-y-3 border-t border-[#26322a] pt-3">
                  {taskLists.length > 0 && (
                    <div className="flex items-center gap-2">
                      <select
                        value={selectedListId}
                        onChange={(e) => handleSelectTaskList(e.target.value)}
                        className="min-h-[40px] flex-1 rounded-md border border-[#2c3a30] bg-[#101612] px-2.5 text-xs text-white"
                      >
                        {taskLists.map((l) => (
                          <option key={l.id} value={l.id}>
                            {l.title}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => loadWorkspaceData(wsToken)}
                        className="min-h-[40px] rounded-md border border-[#2c3a30] px-3 text-xs text-[#cdd8cf] hover:text-white"
                      >
                        Refresh
                      </button>
                    </div>
                  )}

                  <form onSubmit={handleCreateTask} className="flex gap-2">
                    <input
                      type="text"
                      value={newTaskTitle}
                      onChange={(e) => setNewTaskTitle(e.target.value)}
                      placeholder="Add mission objective or dev task..."
                      className="min-h-[42px] flex-1 rounded-md border border-[#2c3a30] bg-[#101612] px-3 text-xs text-white placeholder:text-[#6f8274]"
                    />
                    <button
                      type="submit"
                      className="flex min-h-[42px] items-center gap-1 rounded-md bg-[#e5a93c] px-3 text-xs font-bold text-[#141108]"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Add
                    </button>
                  </form>

                  <div className="max-h-52 space-y-1.5 overflow-y-auto pr-1">
                    {tasksLoading ? (
                      <p className="text-xs text-[#93a698]">Loading Google Tasks...</p>
                    ) : tasks.length === 0 ? (
                      <p className="text-xs text-[#93a698]">No tasks in this list yet.</p>
                    ) : (
                      tasks.map((t) => (
                        <div
                          key={t.id}
                          className="flex items-center justify-between gap-2 rounded-md border border-[#243028] bg-[#111713] px-2.5 py-2"
                        >
                          <button
                            type="button"
                            onClick={() => requestToggleTask(t)}
                            className="flex min-h-[36px] flex-1 items-center gap-2 text-left text-xs"
                          >
                            <span
                              className={`h-4 w-4 shrink-0 rounded border text-center leading-4 ${
                                t.status === 'completed'
                                  ? 'border-[#4fb36d] bg-[#214a2f] text-[#9cf0b6]'
                                  : 'border-[#485c4e]'
                              }`}
                            >
                              {t.status === 'completed' ? '✓' : ''}
                            </span>
                            <span className={t.status === 'completed' ? 'text-[#7e9083] line-through' : 'text-[#e6ece7]'}>
                              {t.title}
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={() => requestDeleteTask(t)}
                            className="flex min-h-[36px] min-w-[36px] items-center justify-center rounded text-[#93a698] hover:text-[#d94a3d]"
                            aria-label={`Delete ${t.title}`}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Field Dossiers & Keep-Compatible Notes */}
            <div className="space-y-3 rounded-lg border border-[#2c3a30] bg-[#151d18] p-3.5">
              <div>
                <h3 className="text-sm font-semibold text-white">Field Dossiers & Lore Notes</h3>
                <p className="text-xs text-[#93a698]">
                  {keepSupported
                    ? 'Connected to Google Keep enterprise notes.'
                    : 'Google Keep API requires enterprise Workspace domain-wide delegation; notes persist locally in your Field Dossier with one-click export.'}
                </p>
              </div>

              <div className="space-y-2">
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={noteTitle}
                    onChange={(e) => setNoteTitle(e.target.value)}
                    placeholder="Dossier title..."
                    className="min-h-[40px] flex-1 rounded-md border border-[#2c3a30] bg-[#101612] px-3 text-xs text-white"
                  />
                  <select
                    value={noteCategory}
                    onChange={(e) => setNoteCategory(e.target.value as FieldDossierNote['category'])}
                    className="min-h-[40px] rounded-md border border-[#2c3a30] bg-[#101612] px-2 text-xs text-white"
                  >
                    <option value="Intel">Intel</option>
                    <option value="Lore">Lore</option>
                    <option value="Dev Note">Dev Note</option>
                    <option value="Mission Log">Mission Log</option>
                  </select>
                </div>
                <textarea
                  rows={2}
                  value={noteBody}
                  onChange={(e) => setNoteBody(e.target.value)}
                  placeholder="Write checkpoint lore, journalist clues, or Godot/Unity dev reminders..."
                  className="w-full rounded-md border border-[#2c3a30] bg-[#101612] p-2.5 text-xs text-white"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!noteTitle.trim() || !noteBody.trim()) return;
                    onSaveDossier({
                      id: `dos-${Date.now()}`,
                      title: noteTitle.trim(),
                      category: noteCategory,
                      body: noteBody.trim(),
                      updatedAt: new Date().toLocaleString(),
                    });
                    setNoteTitle('');
                    setNoteBody('');
                  }}
                  className="min-h-[40px] w-full rounded-md border border-[#3a5242] bg-[#1a2b20] text-xs font-semibold text-[#c9f0d5] hover:border-[#4fb36d]"
                >
                  Save Field Dossier Note
                </button>
              </div>

              <div className="space-y-2">
                {dossiers.map((n) => (
                  <div key={n.id} className="rounded-md border border-[#253229] bg-[#101612] p-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-xs font-semibold text-white">{n.title}</p>
                        <p className="text-[11px] text-[#839688]">
                          {n.category} · {n.updatedAt}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setPendingConfirm({
                            title: 'Delete Field Dossier Note?',
                            description: `Permanently remove "${n.title}" from your saved dossiers.`,
                            confirmLabel: 'Delete Note',
                            onConfirm: () => onDeleteDossier(n.id),
                          })
                        }
                        className="flex min-h-[34px] min-w-[34px] items-center justify-center rounded text-[#839688] hover:text-[#d94a3d]"
                        aria-label={`Delete ${n.title}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <p className="mt-1.5 whitespace-pre-wrap text-xs leading-relaxed text-[#c6d1c8]">
                      {n.body}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Mandatory Confirmation Modal for Workspace / Dossier Mutations */}
      {pendingConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-sm rounded-xl border border-[#394b3f] bg-[#141c17] p-5 shadow-2xl">
            <h4 className="font-display text-lg font-semibold text-[#e5a93c]">
              {pendingConfirm.title}
            </h4>
            <p className="mt-2 text-sm leading-relaxed text-[#cdd8cf]">
              {pendingConfirm.description}
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPendingConfirm(null)}
                className="min-h-[42px] rounded-lg border border-[#344439] px-4 text-xs font-semibold text-[#cdd8cf] hover:text-white"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  const fn = pendingConfirm.onConfirm;
                  setPendingConfirm(null);
                  await fn();
                }}
                className="min-h-[42px] rounded-lg bg-[#d94a3d] px-4 text-xs font-bold text-white hover:bg-[#eb594b]"
              >
                {pendingConfirm.confirmLabel}
              </button>
            </div>
          </div>
        </div>
      )}
    </aside>
  );
};
