import { useCallback, useEffect, useMemo, useState } from 'react';

const DEFAULT_API_BASE = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000').replace(/\/+$/, '');
const DEFAULT_SUPA_URL = (import.meta.env.VITE_SUPABASE_URL || '').replace(/\/+$/, '');
const DEFAULT_SUPA_PUB_KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || '';

// Map backend trait names to DiceBear 9.x avataaars query params
const EXPRESSION_TO_DICEBEAR = {
  happy: { eyes: 'happy', eyebrows: 'defaultNatural', mouth: 'smile' },
  sad: { eyes: 'cry', eyebrows: 'sadConcernedNatural', mouth: 'sad' },
  surprised: { eyes: 'surprised', eyebrows: 'raisedExcitedNatural', mouth: 'screamOpen' },
  calm: { eyes: 'default', eyebrows: 'defaultNatural', mouth: 'default' },
  excited: { eyes: 'winkWacky', eyebrows: 'raisedExcitedNatural', mouth: 'twinkle' },
  angry: { eyes: 'squint', eyebrows: 'angryNatural', mouth: 'serious' },
};

const HAIR_TO_DICEBEAR = {
  babyCurl: 'frizzle',
  bob: 'bob',
  ponytail: 'bigHair',
  longWavy: 'longButNotTooLong',
  bun: 'bun',
  hijab: 'hijab',
  babyTuft: 'shortRound',
  shortNeat: 'shortFlat',
  tousled: 'shortWaved',
  curly: 'shortCurly',
  sidePart: 'theCaesarAndSidePart',
  baldingSides: 'sides',
};

const ACCESSORIES_TO_DICEBEAR = {
  none: null,
  roundGlasses: 'round',
  prescriptionGlasses: 'prescription01',
  sunglasses: 'sunglasses',
  earrings: 'prescription02',
};

const FACIAL_HAIR_TO_DICEBEAR = {
  none: null,
  stubble: 'beardLight',
  moustache: 'moustacheFancy',
  beardLight: 'beardMedium',
};

const CLOTHING_TO_DICEBEAR = {
  onesie: 'overall',
  tShirt: 'shirtCrewNeck',
  schoolUniform: 'collarAndSweater',
  houseDress: 'shirtScoopNeck',
  buttonShirt: 'blazerAndShirt',
  cardigan: 'blazerAndSweater',
};

function buildDiceBearUrl(character, lifeStage, traits = {}) {
  const params = new URLSearchParams();
  params.set('seed', `${character?.id || 'char'}-${lifeStage}`);
  params.set('size', '384');
  params.set('backgroundColor', 'ffffff');

  const expr = EXPRESSION_TO_DICEBEAR[traits.expression] ?? EXPRESSION_TO_DICEBEAR.happy;
  params.set('eyes', expr.eyes);
  params.set('eyebrows', expr.eyebrows);
  params.set('mouth', expr.mouth);

  const top = HAIR_TO_DICEBEAR[traits.hairStyle];
  if (top) {
    params.set('top', top);
    params.set('topProbability', '100');
  }

  if (traits.skinColor) params.set('skinColor', traits.skinColor.replace(/^#/, ''));
  if (traits.hairColor) params.set('hairColor', traits.hairColor.replace(/^#/, ''));

  const clothing = CLOTHING_TO_DICEBEAR[traits.clothing];
  if (clothing) params.set('clothing', clothing);
  if (traits.clothingColor) params.set('clothesColor', traits.clothingColor.replace(/^#/, ''));

  const acc = ACCESSORIES_TO_DICEBEAR[traits.accessories];
  if (acc) {
    params.set('accessories', acc);
    params.set('accessoriesProbability', '100');
  } else {
    params.set('accessoriesProbability', '0');
  }

  const fh = FACIAL_HAIR_TO_DICEBEAR[traits.facialHair];
  if (fh) {
    params.set('facialHair', fh);
    params.set('facialHairProbability', '100');
  } else {
    params.set('facialHairProbability', '0');
  }

  return `https://api.dicebear.com/9.x/avataaars/svg?${params.toString()}`;
}

async function renderSvgUrlToPngBlob(svgUrl, size = 384) {
  const res = await fetch(svgUrl);
  if (!res.ok) throw new Error(`Avatar SVG fetch failed (${res.status})`);
  const svgText = await res.text();
  const svgBlob = new Blob([svgText], { type: 'image/svg+xml;charset=utf-8' });
  const blobUrl = URL.createObjectURL(svgBlob);

  try {
    const img = await new Promise((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not decode avatar SVG for PNG export.'));
      el.src = blobUrl;
    });

    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, size, size);
    ctx.drawImage(img, 0, 0, size, size);

    const pngBlob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
    if (!pngBlob) throw new Error('Canvas PNG export failed.');
    return pngBlob;
  } finally {
    URL.revokeObjectURL(blobUrl);
  }
}

/**
 * TEMPORARY BACKEND TEST SKELETON (dev-only).
 * Lets backend dev visually test `/api/characters/*` + Supabase Storage uploads
 * without modifying Bool's production screens.
 */
export default function CharacterStudioSkeleton({ onClose }) {
  const [apiBase, setApiBase] = useState(DEFAULT_API_BASE);
  const [token, setToken] = useState(() => localStorage.getItem('litale_dev_jwt') || '');
  const [supaUrl, setSupaUrl] = useState(DEFAULT_SUPA_URL);
  const [supaKey, setSupaKey] = useState(DEFAULT_SUPA_PUB_KEY);
  const [email, setEmail] = useState('smoke-test@litale.local');
  const [password, setPassword] = useState('SmokeTestPassword123!');

  const [options, setOptions] = useState(null);
  const [characters, setCharacters] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [activeStage, setActiveStage] = useState('elderly');
  const [draftName, setDraftName] = useState('');
  const [draftStages, setDraftStages] = useState({});
  const [newName, setNewName] = useState('');
  const [newDesign, setNewDesign] = useState('female');

  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const selected = useMemo(
    () => characters.find((c) => c.id === selectedId) ?? characters[0] ?? null,
    [characters, selectedId],
  );

  useEffect(() => {
    if (!selected) return;
    setDraftName(selected.name);
    setDraftStages(selected.stages ?? {});
  }, [selected]);

  const apiFetch = useCallback(
    async (path, init = {}) => {
      const headers = { ...(init.headers ?? {}) };
      if (token.trim()) headers.Authorization = `Bearer ${token.trim()}`;
      const res = await fetch(`${apiBase.replace(/\/+$/, '')}${path}`, { ...init, headers });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(data?.error || `HTTP ${res.status}`);
      }
      return data;
    },
    [apiBase, token],
  );

  const loadAll = useCallback(async () => {
    setBusy(true);
    setErrorMsg('');
    setStatusMsg('Loading characters from backend…');
    try {
      const [opts, list] = await Promise.all([apiFetch('/api/characters/options'), apiFetch('/api/characters')]);
      setOptions(opts);
      setCharacters(list);
      setSelectedId((prev) => (list.some((c) => c.id === prev) ? prev : list[0]?.id ?? null));
      setStatusMsg(`Loaded ${list.length} character(s) from ${apiBase}`);
    } catch (err) {
      setErrorMsg(err.message);
      setStatusMsg('');
    } finally {
      setBusy(false);
    }
  }, [apiFetch, apiBase]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleSupabaseSignIn = async (e) => {
    e.preventDefault();
    if (!supaUrl || !supaKey) {
      setErrorMsg('Enter Supabase URL + Publishable key (or paste a JWT directly below).');
      return;
    }
    setBusy(true);
    setErrorMsg('');
    try {
      const res = await fetch(`${supaUrl.replace(/\/+$/, '')}/auth/v1/token?grant_type=password`, {
        method: 'POST',
        headers: { apikey: supaKey.trim(), 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok || !data.access_token) throw new Error(data?.msg || data?.error_description || 'Sign-in failed');
      setToken(data.access_token);
      localStorage.setItem('litale_dev_jwt', data.access_token);
      setStatusMsg('Signed in! Loading characters…');
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleSaveToken = (val) => {
    setToken(val);
    localStorage.setItem('litale_dev_jwt', val);
  };

  const currentTraits = draftStages[activeStage] ?? {};

  const updateTrait = (key, value) => {
    setDraftStages((prev) => ({
      ...prev,
      [activeStage]: { ...(prev[activeStage] ?? {}), [key]: value },
    }));
  };

  const previewUrl = useMemo(
    () => (selected ? buildDiceBearUrl(selected, activeStage, currentTraits) : ''),
    [selected, activeStage, currentTraits],
  );

  const handleCreateCustom = async (e) => {
    e.preventDefault();
    if (!newName.trim()) return;
    setBusy(true);
    setErrorMsg('');
    try {
      const created = await apiFetch('/api/characters', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: newName.trim(), design: newDesign }),
      });
      setCharacters((prev) => [...prev, created]);
      setSelectedId(created.id);
      setNewName('');
      setStatusMsg(`Created custom character "${created.name}".`);
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleSaveStageAndUpload = async () => {
    if (!selected) return;
    setBusy(true);
    setErrorMsg('');
    try {
      setStatusMsg(`Saving ${draftName} (${activeStage})…`);
      const updated = await apiFetch(`/api/characters/${selected.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: draftName, stages: draftStages }),
      });

      setStatusMsg(`Rendering 384×384 PNG & uploading ${activeStage}_face.png…`);
      const pngBlob = await renderSvgUrlToPngBlob(previewUrl, 384);
      const form = new FormData();
      form.append('file', pngBlob, `${activeStage}_face.png`);
      form.append('lifeStage', activeStage);
      form.append('view', 'face');

      const uploaded = await apiFetch(`/api/characters/${selected.id}/references`, {
        method: 'POST',
        body: form,
      });

      setCharacters((prev) => prev.map((c) => (c.id === updated.id ? uploaded.character : c)));
      setStatusMsg(`Saved traits + uploaded ${uploaded.path} (${uploaded.width}×${uploaded.height} PNG)!`);
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleUploadAllStages = async () => {
    if (!selected || !options?.lifeStages) return;
    setBusy(true);
    setErrorMsg('');
    try {
      let latest = await apiFetch(`/api/characters/${selected.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: draftName, stages: draftStages }),
      });

      for (const stage of options.lifeStages) {
        setStatusMsg(`Uploading ${stage}_face.png (384×384)…`);
        const url = buildDiceBearUrl(latest, stage, draftStages[stage] ?? {});
        const pngBlob = await renderSvgUrlToPngBlob(url, 384);
        const form = new FormData();
        form.append('file', pngBlob, `${stage}_face.png`);
        form.append('lifeStage', stage);
        form.append('view', 'face');
        const res = await apiFetch(`/api/characters/${selected.id}/references`, {
          method: 'POST',
          body: form,
        });
        latest = res.character;
      }

      setCharacters((prev) => prev.map((c) => (c.id === latest.id ? latest : c)));
      setStatusMsg(`Saved all 6 life stages + uploaded 6 PNGs for "${latest.name}"!`);
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleResetDefault = async () => {
    if (!selected) return;
    setBusy(true);
    setErrorMsg('');
    try {
      const reset = await apiFetch(`/api/characters/${selected.id}/reset`, { method: 'POST' });
      setCharacters((prev) => prev.map((c) => (c.id === reset.id ? reset : c)));
      setStatusMsg(`Reset default "${reset.name}" back to template.`);
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteCustom = async () => {
    if (!selected || selected.isDefault) return;
    setBusy(true);
    setErrorMsg('');
    try {
      await apiFetch(`/api/characters/${selected.id}`, { method: 'DELETE' });
      const remaining = characters.filter((c) => c.id !== selected.id);
      setCharacters(remaining);
      setSelectedId(remaining[0]?.id ?? null);
      setStatusMsg(`Deleted "${selected.name}".`);
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setBusy(false);
    }
  };

  const hairChoices = options?.hairStyles?.[selected?.design ?? 'female'] ?? [];
  const savedRefUrl = selected?.referenceUrls?.[activeStage]?.face ?? null;

  return (
    <div className="flex flex-col gap-5 text-litale-ink">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-litale-border bg-white p-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-litale-forest">
            Dev Test Skeleton · Backend Characters API
          </p>
          <h1 className="text-2xl font-bold">Family Character Customizer (Default + Custom · 6 Life Stages)</h1>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="rounded-xl border border-litale-border bg-litale-mint px-4 py-2 text-sm font-semibold hover:bg-litale-butter"
        >
          ← Back to Litale App
        </button>
      </div>

      {/* Auth / Backend connection bar */}
      <div className="rounded-2xl border border-litale-border bg-white p-4 text-sm">
        <div className="grid gap-3 md:grid-cols-3">
          <label className="flex flex-col gap-1">
            <span className="font-semibold">Backend URL</span>
            <input
              value={apiBase}
              onChange={(e) => setApiBase(e.target.value)}
              className="rounded-lg border border-litale-border px-3 py-1.5"
            />
          </label>
          <label className="flex flex-col gap-1 md:col-span-2">
            <span className="font-semibold">
              Bearer JWT <span className="font-normal text-litale-ink/60">(required for STORAGE_MODE=supabase; blank for memory)</span>
            </span>
            <div className="flex gap-2">
              <input
                value={token}
                onChange={(e) => handleSaveToken(e.target.value)}
                placeholder="Paste Supabase access_token or sign in below…"
                className="flex-1 rounded-lg border border-litale-border px-3 py-1.5 font-mono text-xs"
              />
              <button
                type="button"
                onClick={loadAll}
                disabled={busy}
                className="rounded-lg bg-litale-forest px-4 py-1.5 font-semibold text-white hover:bg-litale-forest-hover disabled:opacity-50"
              >
                Reload
              </button>
            </div>
          </label>
        </div>

        <details className="mt-3">
          <summary className="cursor-pointer font-semibold text-litale-forest">
            Sign in with Supabase Email/Password (uses Publishable Key only)
          </summary>
          <form onSubmit={handleSupabaseSignIn} className="mt-2 grid gap-2 md:grid-cols-5">
            <input
              value={supaUrl}
              onChange={(e) => setSupaUrl(e.target.value)}
              placeholder="https://<ref>.supabase.co"
              className="rounded-lg border border-litale-border px-2 py-1.5 text-xs"
            />
            <input
              value={supaKey}
              onChange={(e) => setSupaKey(e.target.value)}
              placeholder="sb_publishable_..."
              className="rounded-lg border border-litale-border px-2 py-1.5 text-xs"
            />
            <input
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="email"
              className="rounded-lg border border-litale-border px-2 py-1.5 text-xs"
            />
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="password"
              className="rounded-lg border border-litale-border px-2 py-1.5 text-xs"
            />
            <button
              type="submit"
              disabled={busy}
              className="rounded-lg bg-litale-forest px-3 py-1.5 text-xs font-semibold text-white"
            >
              Get JWT &amp; Connect
            </button>
          </form>
        </details>

        {statusMsg && <p className="mt-2 font-medium text-litale-forest">{statusMsg}</p>}
        {errorMsg && <p className="mt-2 font-semibold text-red-700">Error: {errorMsg}</p>}
      </div>

      {/* Main 3-column skeleton */}
      <div className="grid gap-5 lg:grid-cols-[260px_minmax(0,1fr)_340px]">
        {/* Left: Character list + Add Custom */}
        <aside className="flex flex-col gap-3 rounded-2xl border border-litale-border bg-white p-4">
          <h2 className="text-lg font-bold">Characters ({characters.length})</h2>
          <div className="flex flex-col gap-2">
            {characters.map((char) => (
              <button
                key={char.id}
                type="button"
                onClick={() => setSelectedId(char.id)}
                className={`flex items-center justify-between rounded-xl border px-3 py-2 text-left text-sm ${
                  selected?.id === char.id
                    ? 'border-litale-forest bg-litale-mint font-bold'
                    : 'border-litale-border bg-white hover:bg-litale-bg'
                }`}
              >
                <div>
                  <div>{char.name}</div>
                  <div className="text-xs font-normal text-litale-ink/60">
                    {char.design} · {char.isDefault ? (char.isCustomized ? 'default (edited)' : 'default') : 'custom'}
                  </div>
                </div>
                <span className="text-xs text-litale-forest">
                  {Object.keys(char.referencePaths ?? {}).length}/6 PNG
                </span>
              </button>
            ))}
          </div>

          <form onSubmit={handleCreateCustom} className="mt-3 flex flex-col gap-2 border-t border-litale-border pt-3">
            <h3 className="text-sm font-bold">+ Add Custom Character</h3>
            <input
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="e.g. Nanay, Ambo, Tito Ben"
              className="rounded-lg border border-litale-border px-3 py-1.5 text-sm"
            />
            <div className="flex gap-2">
              <select
                value={newDesign}
                onChange={(e) => setNewDesign(e.target.value)}
                className="flex-1 rounded-lg border border-litale-border px-2 py-1.5 text-sm"
              >
                <option value="female">female</option>
                <option value="male">male</option>
              </select>
              <button
                type="submit"
                disabled={busy || !newName.trim()}
                className="rounded-lg bg-litale-forest px-3 py-1.5 text-sm font-semibold text-white disabled:opacity-50"
              >
                Create
              </button>
            </div>
          </form>
        </aside>

        {/* Center: Life Stage tabs + Live Avatar + Saved Supabase PNG */}
        <section className="flex flex-col gap-4 rounded-2xl border border-litale-border bg-white p-5">
          {selected ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <input
                  value={draftName}
                  onChange={(e) => setDraftName(e.target.value)}
                  aria-label="Character name"
                  className="rounded-lg border border-litale-border px-3 py-1.5 text-xl font-bold"
                />
                <div className="flex gap-2">
                  {selected.isDefault ? (
                    <button
                      type="button"
                      onClick={handleResetDefault}
                      disabled={busy}
                      className="rounded-lg border border-litale-border px-3 py-1.5 text-xs font-semibold hover:bg-litale-butter"
                    >
                      Reset Default
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={handleDeleteCustom}
                      disabled={busy}
                      className="rounded-lg border border-red-300 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50"
                    >
                      Delete Custom
                    </button>
                  )}
                </div>
              </div>

              {/* 6 Life Stage Tabs */}
              <div className="flex flex-wrap gap-2">
                {(options?.lifeStages ?? ['infant', 'child', 'teen', 'adult', 'middle_aged', 'elderly']).map((stage) => {
                  const hasRef = Boolean(selected.referencePaths?.[stage]?.face);
                  return (
                    <button
                      key={stage}
                      type="button"
                      onClick={() => setActiveStage(stage)}
                      className={`rounded-full px-3 py-1.5 text-sm font-semibold ${
                        activeStage === stage
                          ? 'bg-litale-forest text-white'
                          : 'bg-litale-mint text-litale-ink hover:bg-litale-butter'
                      }`}
                    >
                      {stage.replace('_', ' ')} {hasRef ? '✓' : ''}
                    </button>
                  );
                })}
              </div>

              {/* Side-by-side Live Preview vs Stored Supabase Signed PNG */}
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="flex flex-col items-center rounded-xl border border-dashed border-litale-border bg-litale-bg p-4">
                  <span className="mb-2 text-xs font-bold uppercase text-litale-ink/70">
                    Live Preview ({activeStage} · {currentTraits.expression || 'happy'})
                  </span>
                  <img
                    src={previewUrl}
                    alt={`${draftName} ${activeStage} preview`}
                    className="h-56 w-56 rounded-xl bg-white object-contain shadow-sm"
                  />
                </div>

                <div className="flex flex-col items-center rounded-xl border border-litale-border bg-litale-bg p-4">
                  <span className="mb-2 text-xs font-bold uppercase text-litale-ink/70">
                    Saved in Supabase Storage (Signed URL)
                  </span>
                  {savedRefUrl ? (
                    <img
                      src={savedRefUrl}
                      alt={`${draftName} ${activeStage} saved PNG`}
                      className="h-56 w-56 rounded-xl bg-white object-contain shadow-sm"
                    />
                  ) : (
                    <div className="flex h-56 w-56 items-center justify-center rounded-xl bg-white p-4 text-center text-xs text-litale-ink/60">
                      No PNG uploaded for <strong>{activeStage}</strong> yet. Click &quot;Save &amp; Upload PNG&quot; below.
                    </div>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={handleSaveStageAndUpload}
                  disabled={busy}
                  className="flex-1 rounded-xl bg-litale-forest px-4 py-2.5 text-sm font-bold text-white hover:bg-litale-forest-hover disabled:opacity-50"
                >
                  Save &amp; Upload {activeStage} PNG (384×384)
                </button>
                <button
                  type="button"
                  onClick={handleUploadAllStages}
                  disabled={busy}
                  className="rounded-xl border border-litale-forest bg-litale-butter px-4 py-2.5 text-sm font-bold text-litale-ink hover:opacity-90 disabled:opacity-50"
                >
                  Save &amp; Upload All 6 Ages
                </button>
              </div>
            </>
          ) : (
            <p className="text-sm text-litale-ink/70">Connect to backend to load characters.</p>
          )}
        </section>

        {/* Right: Trait & Expression Controls */}
        <aside className="flex flex-col gap-3 rounded-2xl border border-litale-border bg-white p-4 text-sm">
          <h2 className="text-lg font-bold">Customize: {activeStage.replace('_', ' ')}</h2>

          {/* Expression pills */}
          <div>
            <span className="mb-1 block font-semibold">Expression</span>
            <div className="flex flex-wrap gap-1.5">
              {(options?.expressions ?? ['happy', 'sad', 'surprised', 'calm', 'excited', 'angry']).map((expr) => (
                <button
                  key={expr}
                  type="button"
                  onClick={() => updateTrait('expression', expr)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-semibold ${
                    currentTraits.expression === expr
                      ? 'bg-litale-forest text-white'
                      : 'bg-litale-mint text-litale-ink hover:bg-litale-butter'
                  }`}
                >
                  {expr}
                </button>
              ))}
            </div>
          </div>

          <label className="flex flex-col gap-1">
            <span className="font-semibold">Hair Style</span>
            <select
              value={currentTraits.hairStyle || ''}
              onChange={(e) => updateTrait('hairStyle', e.target.value)}
              className="rounded-lg border border-litale-border px-2 py-1.5"
            >
              {hairChoices.map((h) => (
                <option key={h} value={h}>
                  {h}
                </option>
              ))}
            </select>
          </label>

          <label className="flex flex-col gap-1">
            <span className="font-semibold">Accessories</span>
            <select
              value={currentTraits.accessories || 'none'}
              onChange={(e) => updateTrait('accessories', e.target.value)}
              className="rounded-lg border border-litale-border px-2 py-1.5"
            >
              {(options?.accessories ?? ['none']).map((a) => (
                <option key={a} value={a}>
                  {a}
                </option>
              ))}
            </select>
          </label>

          <label className="flex flex-col gap-1">
            <span className="font-semibold">Facial Hair</span>
            <select
              value={currentTraits.facialHair || 'none'}
              onChange={(e) => updateTrait('facialHair', e.target.value)}
              className="rounded-lg border border-litale-border px-2 py-1.5"
            >
              {(options?.facialHair ?? ['none']).map((f) => (
                <option key={f} value={f}>
                  {f}
                </option>
              ))}
            </select>
          </label>

          <label className="flex flex-col gap-1">
            <span className="font-semibold">Clothing</span>
            <select
              value={currentTraits.clothing || ''}
              onChange={(e) => updateTrait('clothing', e.target.value)}
              className="rounded-lg border border-litale-border px-2 py-1.5"
            >
              {(options?.clothing ?? []).map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </label>

          {/* Swatch pickers */}
          {[
            { label: 'Skin Color', key: 'skinColor', list: options?.skinColors ?? [] },
            { label: 'Hair Color', key: 'hairColor', list: options?.hairColors ?? [] },
            { label: 'Clothing Color', key: 'clothingColor', list: options?.clothingColors ?? [] },
          ].map(({ label, key, list }) => (
            <div key={key}>
              <span className="mb-1 block font-semibold">{label}</span>
              <div className="flex flex-wrap gap-2">
                {list.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    aria-label={`${label} #${hex}`}
                    onClick={() => updateTrait(key, hex)}
                    style={{ backgroundColor: `#${hex}` }}
                    className={`h-7 w-7 rounded-full border-2 ${
                      currentTraits[key] === hex ? 'scale-110 border-litale-forest ring-2 ring-litale-forest' : 'border-white shadow'
                    }`}
                  />
                ))}
              </div>
            </div>
          ))}

          <label className="flex flex-col gap-1">
            <span className="font-semibold">Notes (for AI prompt / review)</span>
            <input
              value={currentTraits.notes || ''}
              onChange={(e) => updateTrait('notes', e.target.value)}
              placeholder="e.g. mole on cheek, floral dress"
              className="rounded-lg border border-litale-border px-2 py-1.5"
            />
          </label>
        </aside>
      </div>
    </div>
  );
}
