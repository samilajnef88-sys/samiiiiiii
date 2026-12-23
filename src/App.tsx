import { useEffect, useRef, useState, useCallback } from 'react';
import {
  Play,
  Upload,
  Map as MapIcon,
  Users,
  Settings as SettingsIcon,
  LogIn,
  LogOut,
  Shield,
} from 'lucide-react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  DEFAULT_SETTINGS,
  DIFFICULTY_CONFIGS,
  type CustomEnemy,
  type DifficultyLevel,
  type GameMode,
  type GameOverSnapshot,
  type GameScreenState,
  type GameSettings,
  type HudSnapshot,
  type MapId,
  type ModalId,
  type MultiplayerRoomState,
  type VictorySnapshot,
} from './types/game';
import { MAP_THEMES } from './game/maps';
import { FriendsHorrorEngine } from './game/engine';
import {
  buildPresetEnemies,
  deleteEnemyFromDb,
  getBestEscapeTime,
  getBestSurvivalTime,
  loadClearedLevels,
  loadEnemiesFromDb,
  loadSavedSettings,
  loadUnlockedLevels,
  saveClearedLevels,
  saveEnemyToDb,
  saveSettings,
  saveUnlockedLevels,
  setBestEscapeTime,
  setBestSurvivalTime,
} from './utils/enemyStorage';
import {
  auth,
  checkUserIsAdmin,
  deleteRemoteMonsterMeta,
  listRemoteMonsters,
  loadOrCreateUserProfile,
  saveRemoteMonsterMeta,
  saveUserLevelRecord,
  saveUserPreferences,
  signInWithGoogle,
  signOutUser,
  testConnection,
} from './firebase/client';
import { MultiplayerRoomClient } from './utils/multiplayerClient';
import { GameHud } from './components/GameHud';
import { EntityManagerModal } from './components/EntityManagerModal';
import { MapSelectModal } from './components/MapSelectModal';
import { MultiplayerModal } from './components/MultiplayerModal';
import { SettingsModal } from './components/SettingsModal';
import { GameOverModal, PauseModal, VictoryModal } from './components/StatusModals';

const INITIAL_HUD: HudSnapshot = {
  survivedSeconds: 0,
  stamina: 1,
  isSprinting: false,
  isGrounded: true,
  dangerLevel: 0,
  nearestEnemyDistance: Infinity,
  nearestEnemyName: '',
  activeEnemyCount: 0,
  playerX: 0,
  playerZ: 0,
  playerYaw: 0,
  pointerLocked: false,
  threatBlipAngles: [],
  keyBlips: [],
  doorBlip: null,
  keysCollected: 0,
  keysRequired: 0,
  doorUnlocked: false,
  pickupToast: '',
  closeCalls: 0,
  nextWaveIn: 22,
  multiplayerCount: 1,
};

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<FriendsHorrorEngine | null>(null);
  const mpClientRef = useRef<MultiplayerRoomClient | null>(null);

  const [screenState, setScreenState] = useState<GameScreenState>('title');
  const [activeModal, setActiveModal] = useState<ModalId>('none');
  const [selectedMap, setSelectedMap] = useState<MapId>('backrooms');
  const [selectedMode, setSelectedMode] = useState<GameMode>('escape');
  const [settings, setSettings] = useState<GameSettings>(() => loadSavedSettings(DEFAULT_SETTINGS));
  const [enemies, setEnemies] = useState<CustomEnemy[]>(() => buildPresetEnemies());
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [gameOverSnap, setGameOverSnap] = useState<GameOverSnapshot | null>(null);
  const [victorySnap, setVictorySnap] = useState<VictorySnapshot | null>(null);

  // Level progression state (synced locally + Firestore when logged in)
  const [unlockedLevels, setUnlockedLevels] = useState<MapId[]>(() => loadUnlockedLevels());
  const [clearedLevels, setClearedLevels] = useState<MapId[]>(() => loadClearedLevels());
  const [escapeBestTimes, setEscapeBestTimes] = useState<Record<string, number>>({});
  const [totalEscapes, setTotalEscapes] = useState(0);

  // Firebase Auth state
  const [user, setUser] = useState<User | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  // Multiplayer room state
  const [mpConnected, setMpConnected] = useState(false);
  const [mpRoom, setMpRoom] = useState<MultiplayerRoomState | null>(null);
  const [mpLocalId, setMpLocalId] = useState<string | null>(null);
  const [mpError, setMpError] = useState<string | null>(null);

  // Refs so callbacks inside mounted WebGL engine always see latest state without remounting
  const modeRef = useRef(selectedMode);
  const mapRef = useRef(selectedMap);
  const enemiesRef = useRef(enemies);
  const screenRef = useRef(screenState);
  const modalRef = useRef(activeModal);
  const userRef = useRef(user);
  const isAdminRef = useRef(isAdmin);
  const settingsRef = useRef(settings);
  const unlockedRef = useRef(unlockedLevels);
  const clearedRef = useRef(clearedLevels);
  const totalEscapesRef = useRef(totalEscapes);

  modeRef.current = selectedMode;
  mapRef.current = selectedMap;
  enemiesRef.current = enemies;
  screenRef.current = screenState;
  modalRef.current = activeModal;
  userRef.current = user;
  isAdminRef.current = isAdmin;
  settingsRef.current = settings;
  unlockedRef.current = unlockedLevels;
  clearedRef.current = clearedLevels;
  totalEscapesRef.current = totalEscapes;

  // Startup Firestore connection probe
  useEffect(() => {
    void testConnection();
  }, []);

  // Load persisted custom enemies from IndexedDB on mount + sync remote soundNames metadata
  useEffect(() => {
    let active = true;
    loadEnemiesFromDb()
      .then(async (list) => {
        if (!active) return;
        let merged = list;
        try {
          const remote = await listRemoteMonsters();
          if (remote.length > 0) {
            const byId = new Map(remote.map((r) => [r.id, r]));
            merged = list.map((item) => {
              const r = byId.get(item.id);
              if (!r) return item;
              return {
                ...item,
                name: r.name,
                archetype: r.archetype,
                speedMultiplier: r.speedMultiplier,
                soundPitch: r.soundPitch,
                accentColor: r.accentColor,
                soundNames: r.soundNames.length > 0 ? r.soundNames : item.soundNames,
              };
            });
          }
        } catch {
          // Ignore if offline or unauthenticated
        }
        if (!active) return;
        setEnemies(merged);
        engineRef.current?.updateRoster(merged);
      })
      .catch(() => {
        // Preset enemies are already loaded
      });
    return () => {
      active = false;
    };
  }, []);

  // Firebase Auth listener + load cloud profile & records on sign-in
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      if (!nextUser) {
        setIsAdmin(false);
        return;
      }
      void (async () => {
        const adminStatus = await checkUserIsAdmin(nextUser);
        setIsAdmin(adminStatus);
        try {
          const { profile, records } = await loadOrCreateUserProfile(nextUser, {
            graphicsQuality: settingsRef.current.graphicsQuality,
            difficulty: settingsRef.current.difficulty,
          });

          const mergedUnlocked = Array.from(
            new Set<MapId>(['backrooms', ...unlockedRef.current, ...profile.unlockedLevels]),
          );
          const mergedCleared = Array.from(
            new Set<MapId>([...clearedRef.current, ...profile.clearedLevels]),
          );
          setUnlockedLevels(mergedUnlocked);
          saveUnlockedLevels(mergedUnlocked);
          setClearedLevels(mergedCleared);
          saveClearedLevels(mergedCleared);
          setTotalEscapes(Math.max(totalEscapesRef.current, profile.totalEscapes));

          const escTimes: Record<string, number> = {};
          for (const [mapId, rec] of Object.entries(records)) {
            if (rec.bestEscapeSec > 0) {
              const localBest = getBestEscapeTime(mapId);
              const best = localBest > 0 ? Math.min(localBest, rec.bestEscapeSec) : rec.bestEscapeSec;
              setBestEscapeTime(mapId, best);
              escTimes[mapId] = best;
            }
            if (rec.bestSurvivalSec > 0) {
              const localSurv = getBestSurvivalTime(mapId);
              if (rec.bestSurvivalSec > localSurv) {
                setBestSurvivalTime(mapId, rec.bestSurvivalSec);
              }
            }
          }
          setEscapeBestTimes(escTimes);

          setSettings((prev) => {
            const next: GameSettings = {
              ...prev,
              graphicsQuality: profile.graphicsQuality || prev.graphicsQuality,
              difficulty: profile.difficulty || prev.difficulty,
            };
            saveSettings(next);
            engineRef.current?.updateSettings(next);
            return next;
          });
        } catch (err) {
          console.error('Could not sync cloud profile:', err);
        }
      })();
    });
    return () => unsub();
  }, []);

  // Initialize Three.js engine once
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const engine = new FriendsHorrorEngine(
      container,
      settings,
      selectedMap,
      enemiesRef.current,
      {
        onHudUpdate: (nextHud) => setHud(nextHud),
        onGameOver: (snap) => {
          setGameOverSnap(snap);
          setScreenState('gameover');
          const activeUser = userRef.current;
          if (activeUser) {
            void saveUserLevelRecord(activeUser, snap.mapId, {
              bestEscapeSec: getBestEscapeTime(snap.mapId),
              bestSurvivalSec: snap.bestSeconds,
              cleared: clearedRef.current.includes(snap.mapId),
            }).catch(() => {});
          }
        },
        onVictory: (snap) => {
          setVictorySnap(snap);
          setScreenState('victory');

          const nextCleared = Array.from(new Set<MapId>([...clearedRef.current, snap.mapId]));
          const nextUnlocked = snap.nextMapId
            ? Array.from(new Set<MapId>([...unlockedRef.current, snap.nextMapId]))
            : unlockedRef.current;
          const nextEscapes = totalEscapesRef.current + 1;

          setClearedLevels(nextCleared);
          saveClearedLevels(nextCleared);
          setUnlockedLevels(nextUnlocked);
          saveUnlockedLevels(nextUnlocked);
          setTotalEscapes(nextEscapes);
          setEscapeBestTimes((prev) => ({
            ...prev,
            [snap.mapId]: snap.bestEscapeSeconds,
          }));

          const activeUser = userRef.current;
          if (activeUser) {
            void saveUserLevelRecord(activeUser, snap.mapId, {
              bestEscapeSec: snap.bestEscapeSeconds,
              bestSurvivalSec: getBestSurvivalTime(snap.mapId),
              cleared: true,
            }).catch(() => {});
            void saveUserPreferences(activeUser, {
              graphicsQuality: settingsRef.current.graphicsQuality,
              difficulty: settingsRef.current.difficulty,
              unlockedLevels: nextUnlocked,
              clearedLevels: nextCleared,
              totalEscapes: nextEscapes,
            }).catch(() => {});
          }
        },
        onPointerLockChange: (locked) => {
          setHud((prev) => (prev.pointerLocked === locked ? prev : { ...prev, pointerLocked: locked }));
        },
        onLocalMoveBroadcast: (x, y, z, yaw, alive) => {
          mpClientRef.current?.sendMove(x, y, z, yaw, alive);
        },
        onLocalCaughtBroadcast: (killerName) => {
          mpClientRef.current?.sendCaught(killerName);
        },
      },
    );
    engineRef.current = engine;

    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      engine.startRun(modeRef.current, mapRef.current);
      setScreenState('playing');
    } else {
      document.body.dataset.state = 'title';
    }

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sync Pause/Escape state mirror back from engine key handler
  useEffect(() => {
    const syncPauseKey = (e: KeyboardEvent) => {
      if (e.code === 'Escape' || e.code === 'KeyP') {
        if (modalRef.current !== 'none') {
          if (e.code === 'Escape') setActiveModal('none');
          return;
        }
        const ds = document.body.dataset.state as GameScreenState;
        if (ds === 'playing' || ds === 'paused') {
          setScreenState(ds);
        }
      }
      if (
        screenRef.current === 'title' &&
        modalRef.current === 'none' &&
        (e.code === 'Enter' || e.code === 'Space')
      ) {
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag !== 'INPUT' && tag !== 'TEXTAREA' && tag !== 'SELECT' && tag !== 'BUTTON') {
          e.preventDefault();
          startSinglePlayer(modeRef.current);
        }
      }
    };
    window.addEventListener('keydown', syncPauseKey);
    return () => window.removeEventListener('keydown', syncPauseKey);
  });

  useEffect(() => {
    return () => {
      mpClientRef.current?.dispose();
      mpClientRef.current = null;
    };
  }, []);

  const handleGoogleSignIn = useCallback(async () => {
    setAuthBusy(true);
    setAuthError(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Sign-in cancelled or failed.';
      if (!msg.includes('popup-closed-by-user')) {
        setAuthError('Could not complete Google sign-in.');
      }
    } finally {
      setAuthBusy(false);
    }
  }, []);

  const handleGoogleSignOut = useCallback(async () => {
    setAuthBusy(true);
    try {
      await signOutUser();
    } finally {
      setAuthBusy(false);
    }
  }, []);

  const ensureMpClient = useCallback(() => {
    if (mpClientRef.current) return mpClientRef.current;
    const client = new MultiplayerRoomClient({
      onStatusChange: (connected) => setMpConnected(connected),
      onRoomUpdate: (room, localId) => {
        setMpRoom(room);
        setMpLocalId(localId);
        if (room) {
          engineRef.current?.syncRemotePlayers(room.players, localId);
        } else {
          engineRef.current?.syncRemotePlayers([], null);
        }
      },
      onGameStarted: (room) => {
        setMpRoom(room);
        setSelectedMap(room.mapId);
        setSelectedMode('multiplayer');
        setActiveModal('none');
        setSettings((prev) => {
          const next = { ...prev, difficulty: room.difficulty };
          saveSettings(next);
          engineRef.current?.updateSettings(next);
          return next;
        });
        setGameOverSnap(null);
        setVictorySnap(null);
        engineRef.current?.startRun('multiplayer', room.mapId);
        setScreenState('playing');
      },
      onError: (msg) => setMpError(msg),
    });
    mpClientRef.current = client;
    client.connect();
    return client;
  }, []);

  const startSinglePlayer = useCallback((mode: GameMode, overrideMapId?: MapId) => {
    const targetMap = overrideMapId ?? mapRef.current;
    if (overrideMapId) setSelectedMap(overrideMapId);
    setActiveModal('none');
    setGameOverSnap(null);
    setVictorySnap(null);
    setSelectedMode(mode);
    (document.activeElement as HTMLElement | null)?.blur?.();
    engineRef.current?.updateRoster(enemiesRef.current);
    engineRef.current?.startRun(mode, targetMap);
    setScreenState('playing');
  }, []);

  const handleSettingsChange = useCallback((next: GameSettings) => {
    setSettings(next);
    saveSettings(next);
    engineRef.current?.updateSettings(next);
    const activeUser = userRef.current;
    if (
      activeUser &&
      (next.graphicsQuality !== settingsRef.current.graphicsQuality ||
        next.difficulty !== settingsRef.current.difficulty)
    ) {
      void saveUserPreferences(activeUser, {
        graphicsQuality: next.graphicsQuality,
        difficulty: next.difficulty,
        unlockedLevels: unlockedRef.current,
        clearedLevels: clearedRef.current,
        totalEscapes: totalEscapesRef.current,
      }).catch(() => {});
    }
  }, []);

  const handleMapSelect = useCallback((mapId: MapId) => {
    setSelectedMap(mapId);
    engineRef.current?.setMap(mapId);
  }, []);

  const handleDifficultySelect = useCallback(
    (diff: DifficultyLevel) => {
      handleSettingsChange({ ...settings, difficulty: diff });
    },
    [handleSettingsChange, settings],
  );

  const handleSaveEnemy = useCallback(async (enemy: CustomEnemy) => {
    if (!isAdminRef.current) return;
    await saveEnemyToDb(enemy);
    const activeUser = userRef.current;
    if (activeUser) {
      void saveRemoteMonsterMeta(activeUser, enemy).catch(() => {});
    }
    setEnemies((prev) => {
      const idx = prev.findIndex((e) => e.id === enemy.id);
      const next = idx >= 0 ? prev.map((e, i) => (i === idx ? enemy : e)) : [...prev, enemy];
      engineRef.current?.updateRoster(next);
      return next;
    });
  }, []);

  const handleDeleteEnemy = useCallback(async (id: string) => {
    if (!isAdminRef.current) return;
    await deleteEnemyFromDb(id);
    if (userRef.current) {
      void deleteRemoteMonsterMeta(id).catch(() => {});
    }
    setEnemies((prev) => {
      const next = prev.filter((e) => e.id !== id);
      engineRef.current?.updateRoster(next);
      return next;
    });
  }, []);

  const handleToggleEnemy = useCallback(async (enemy: CustomEnemy) => {
    const updated = { ...enemy, enabled: !enemy.enabled, updatedAt: Date.now() };
    await saveEnemyToDb(updated);
    setEnemies((prev) => {
      const next = prev.map((e) => (e.id === updated.id ? updated : e));
      engineRef.current?.updateRoster(next);
      return next;
    });
  }, []);

  const handlePauseToggle = useCallback((paused: boolean) => {
    engineRef.current?.setPaused(paused);
    setScreenState(paused ? 'paused' : 'playing');
  }, []);

  const handleReturnToTitle = useCallback(() => {
    setActiveModal('none');
    setGameOverSnap(null);
    setVictorySnap(null);
    engineRef.current?.returnToTitle();
    setScreenState('title');
  }, []);

  const enabledCustomCount = enemies.filter((e) => e.enabled).length;
  const activeMapMeta = MAP_THEMES[selectedMap];
  const diffMeta = DIFFICULTY_CONFIGS[settings.difficulty];

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#090a0c]">
      {/* Dedicated isolated WebGL canvas mount — React HUD never tears this down */}
      <div ref={mountRef} className="fixed inset-0 w-full h-full z-0" />

      {/* TITLE SCREEN OVERLAY */}
      {screenState === 'title' && (
        <div className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between">
          <div
            className="fixed inset-0 pointer-events-none"
            style={{
              background:
                'linear-gradient(90deg, rgba(6,7,9,0.92) 0%, rgba(6,7,9,0.68) 38%, rgba(6,7,9,0.18) 72%, rgba(6,7,9,0.42) 100%)',
            }}
          />
          <div className="fixed inset-0 vhs-scanlines opacity-24 pointer-events-none" />

          {/* Top-Right Account Bar (Google Sign-In + Admin indicator) */}
          <div className="fixed top-5 right-6 z-20 flex flex-col items-end gap-1.5 pointer-events-auto">
            {user ? (
              <div className="flex items-center gap-2.5 px-3 py-1.5 bg-[#101318]/90 border border-[#e8e6e1]/18">
                {user.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt={user.displayName || 'Account'}
                    className="w-6 h-6 object-cover border border-[#e8e6e1]/20"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <div className="w-6 h-6 bg-[#d92632] flex items-center justify-center text-[11px] font-bold text-white">
                    {(user.displayName || user.email || 'U')[0].toUpperCase()}
                  </div>
                )}
                <div className="flex flex-col leading-tight">
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-medium text-[#e8e6e1] max-w-[130px] truncate">
                      {user.displayName || user.email}
                    </span>
                    {isAdmin && (
                      <span
                        data-testid="admin-badge"
                        className="flex items-center gap-0.5 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider bg-[#d92632]/25 border border-[#d92632]/60 text-[#ff9aa0]"
                      >
                        <Shield className="w-2.5 h-2.5" /> Admin
                      </span>
                    )}
                  </div>
                  <span className="text-[10px] font-mono text-[#8e95a0]">
                    {clearedLevels.length}/8 Escaped
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => void handleGoogleSignOut()}
                  disabled={authBusy}
                  aria-label="Sign out"
                  title="Sign out"
                  className="ml-1 w-7 h-7 flex items-center justify-center text-[#9ba1ab] hover:text-white hover:bg-[#232833] cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                data-testid="google-signin-btn"
                onClick={() => void handleGoogleSignIn()}
                disabled={authBusy}
                className="flex items-center gap-2 px-3.5 py-2 bg-[#12161c]/90 border border-[#e8e6e1]/24 hover:border-[#e8e6e1]/55 text-xs font-medium text-[#e8e6e1] transition-colors cursor-pointer"
              >
                <LogIn className="w-3.5 h-3.5 text-[#d92632]" />
                <span>{authBusy ? 'Signing in...' : 'Sign in with Google'}</span>
              </button>
            )}
            {authError && <span className="text-[11px] text-[#ff6b72]">{authError}</span>}
          </div>

          {/* Main Asymmetric Left Lockup */}
          <main className="relative z-10 flex-1 flex flex-col justify-center px-8 sm:px-14 max-w-xl pointer-events-auto">
            <svg
              viewBox="0 0 380 86"
              className="w-72 sm:w-[360px] h-auto mb-3"
              aria-label="FRIENDS.EXE"
              role="img"
            >
              <g>
                <text
                  x="3"
                  y="64"
                  fill="#d92632"
                  opacity="0.45"
                  fontFamily="Oswald, Arial Narrow, sans-serif"
                  fontWeight="700"
                  fontSize="66"
                  letterSpacing="3"
                >
                  FRIENDS.EXE
                </text>
                <text
                  x="0"
                  y="62"
                  fill="#e8e6e1"
                  fontFamily="Oswald, Arial Narrow, sans-serif"
                  fontWeight="700"
                  fontSize="66"
                  letterSpacing="3"
                >
                  FRIENDS.EXE
                </text>
                <rect x="0" y="72" width="142" height="3" fill="#d92632" />
                <rect x="150" y="72" width="44" height="3" fill="#e8e6e1" opacity="0.35" />
              </g>
            </svg>

            <p className="text-sm text-[#b8bcc4] max-w-md leading-relaxed mb-7">
              Collect the keys, unlock the Escape Door, and outrun custom monsters across Backrooms, Dreamcore, and Found Footage levels.
            </p>

            {/* Compact Game Mode Selector */}
            <div className="flex flex-wrap items-center gap-1 p-1 bg-[#11141a]/88 border border-[#e8e6e1]/16 w-fit mb-5">
              {(
                [
                  { id: 'escape', label: 'Escape' },
                  { id: 'survival', label: 'Survival' },
                  { id: 'endless', label: 'Endless Chase' },
                  { id: 'custom', label: 'Custom Hunt' },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setSelectedMode(m.id)}
                  className={`px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    selectedMode === m.id
                      ? 'bg-[#e8e6e1] text-[#0b0d10]'
                      : 'text-[#aeb4be] hover:text-[#e8e6e1]'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            {/* Primary Play CTA */}
            <div className="flex flex-col gap-3 w-full max-w-xs">
              <button
                type="button"
                data-start="true"
                onClick={() => startSinglePlayer(selectedMode)}
                className="flex items-center justify-center gap-2.5 py-3.5 px-6 bg-[#d92632] hover:bg-[#f0323f] text-white font-display text-xl font-semibold tracking-wider transition-colors cursor-pointer"
              >
                <Play className="w-5 h-5 fill-current" />
                <span>PLAY</span>
              </button>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setActiveModal('entities')}
                  className="flex items-center gap-2 py-2.5 px-3 bg-[#12161c]/88 border border-[#e8e6e1]/16 hover:border-[#e8e6e1]/45 text-xs font-medium text-[#e8e6e1] transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Upload className="w-3.5 h-3.5 text-[#d92632]" />
                  <span>Entities ({enemies.length})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveModal('maps')}
                  className="flex items-center gap-2 py-2.5 px-3 bg-[#12161c]/88 border border-[#e8e6e1]/16 hover:border-[#e8e6e1]/45 text-xs font-medium text-[#e8e6e1] transition-colors cursor-pointer whitespace-nowrap"
                >
                  <MapIcon className="w-3.5 h-3.5 text-[#9096a0]" />
                  <span>Maps (8)</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMpError(null);
                    ensureMpClient();
                    setActiveModal('multiplayer');
                  }}
                  className="flex items-center gap-2 py-2.5 px-3 bg-[#12161c]/88 border border-[#e8e6e1]/16 hover:border-[#e8e6e1]/45 text-xs font-medium text-[#e8e6e1] transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Users className="w-3.5 h-3.5 text-[#9096a0]" />
                  <span>Multiplayer</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveModal('settings')}
                  className="flex items-center gap-2 py-2.5 px-3 bg-[#12161c]/88 border border-[#e8e6e1]/16 hover:border-[#e8e6e1]/45 text-xs font-medium text-[#e8e6e1] transition-colors cursor-pointer whitespace-nowrap"
                >
                  <SettingsIcon className="w-3.5 h-3.5 text-[#9096a0]" />
                  <span>Settings</span>
                </button>
              </div>

              <div className="flex items-center gap-2 text-xs text-[#9096a0] pt-1 flex-wrap">
                <span>{activeMapMeta.name}</span>
                <span aria-hidden="true">·</span>
                <span>{diffMeta.label}</span>
                <span aria-hidden="true">·</span>
                <span className="uppercase font-mono text-[11px]">{settings.graphicsQuality}</span>
                {selectedMode === 'custom' && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">{enabledCustomCount} selected</span>
                  </>
                )}
              </div>
            </div>
          </main>

          {/* Clean single-line bottom control hint */}
          <footer className="relative z-10 px-8 sm:px-14 pb-5 text-xs text-[#9096a0]/90 tracking-wide">
            <span>WASD Move</span>
            <span className="mx-2" aria-hidden="true"> · </span>
            <span>Shift Sprint</span>
            <span className="mx-2" aria-hidden="true"> · </span>
            <span>Space Jump</span>
            <span className="mx-2" aria-hidden="true"> · </span>
            <span>Mouse Look</span>
            <span className="mx-2" aria-hidden="true"> · </span>
            <span>Esc Pause</span>
          </footer>
        </div>
      )}

      {/* ACTIVE GAMEPLAY HUD */}
      {screenState === 'playing' && (
        <GameHud
          hud={hud}
          mapId={selectedMap}
          mode={selectedMode}
          muted={settings.muted}
          glitchIntensity={settings.glitchIntensity}
          onToggleMute={() => handleSettingsChange({ ...settings, muted: !settings.muted })}
          onPause={() => handlePauseToggle(true)}
          onRestart={() => startSinglePlayer(selectedMode)}
          onLockPointer={() => engineRef.current?.requestPointerLock()}
        />
      )}

      {/* PAUSE MODAL */}
      {screenState === 'paused' && activeModal === 'none' && (
        <PauseModal
          onResume={() => handlePauseToggle(false)}
          onRestart={() => startSinglePlayer(selectedMode)}
          onOpenEntities={() => setActiveModal('entities')}
          onReturnToTitle={handleReturnToTitle}
        />
      )}

      {/* GAME OVER MODAL */}
      {screenState === 'gameover' && gameOverSnap && (
        <GameOverModal
          snapshot={gameOverSnap}
          onRetry={() => startSinglePlayer(selectedMode)}
          onReturnToTitle={handleReturnToTitle}
        />
      )}

      {/* VICTORY / ESCAPED MODAL */}
      {screenState === 'victory' && victorySnap && (
        <VictoryModal
          snapshot={victorySnap}
          onNextLevel={(nextMapId) => startSinglePlayer('escape', nextMapId)}
          onReplay={() => startSinglePlayer(selectedMode, victorySnap.mapId)}
          onReturnToTitle={handleReturnToTitle}
        />
      )}

      {/* SUB-MENUS */}
      {activeModal === 'entities' && (
        <EntityManagerModal
          enemies={enemies}
          isAdmin={isAdmin}
          userEmail={user?.email ?? null}
          onRequestSignIn={() => void handleGoogleSignIn()}
          onSaveEnemy={handleSaveEnemy}
          onDeleteEnemy={handleDeleteEnemy}
          onToggleEnemy={handleToggleEnemy}
          onClose={() => setActiveModal('none')}
        />
      )}

      {activeModal === 'maps' && (
        <MapSelectModal
          selectedMap={selectedMap}
          selectedDifficulty={settings.difficulty}
          unlockedLevels={unlockedLevels}
          clearedLevels={clearedLevels}
          escapeBestTimes={escapeBestTimes}
          isAdmin={isAdmin}
          onSelectMap={handleMapSelect}
          onSelectDifficulty={handleDifficultySelect}
          onClose={() => setActiveModal('none')}
        />
      )}

      {activeModal === 'multiplayer' && (
        <MultiplayerModal
          connected={mpConnected}
          room={mpRoom}
          localId={mpLocalId}
          selectedMap={selectedMap}
          selectedDifficulty={settings.difficulty}
          error={mpError}
          onCreateRoom={(name) => {
            setMpError(null);
            ensureMpClient().createRoom(
              name,
              selectedMap,
              settings.difficulty,
              enemies.slice(0, 6).map((e) => ({
                id: e.id,
                name: e.name,
                archetype: e.archetype,
                accentColor: e.accentColor,
              })),
            );
          }}
          onJoinRoom={(code, name) => {
            setMpError(null);
            ensureMpClient().joinRoom(code, name);
          }}
          onLeaveRoom={() => {
            mpClientRef.current?.leaveRoom();
            setMpError(null);
          }}
          onUpdateRoom={(mapId, difficulty) => {
            ensureMpClient().updateRoom(mapId, difficulty);
          }}
          onStartMatch={() => {
            ensureMpClient().startGame();
          }}
          onClose={() => setActiveModal('none')}
        />
      )}

      {activeModal === 'settings' && (
        <SettingsModal
          settings={settings}
          onChange={handleSettingsChange}
          onClose={() => setActiveModal('none')}
        />
      )}
    </div>
  );
}
