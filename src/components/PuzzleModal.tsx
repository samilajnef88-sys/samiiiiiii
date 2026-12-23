import { useEffect, useMemo, useRef, useState } from 'react';
import { X, Cpu, KeyRound, Radio, RotateCw, CheckCircle2, Cable, Waves, Grid3x3 } from 'lucide-react';
import type { PuzzleKind } from '../types/game';
import {
  evaluateCircuitGrid,
  evaluateFrequencyMatch,
  evaluateKeypadGuess,
  generateCircuitPuzzle,
  generateFrequencyPuzzle,
  generateKeypadPuzzle,
  generateLightsPuzzle,
  generateSignalSequence,
  generateWirePatchPuzzle,
  getCellOpenings,
  getPuzzleLabel,
  isLightsSolved,
  isWirePatchSolved,
  toggleLightsCell,
  type CircuitCell,
  type DigitFeedback,
  type FrequencyTarget,
} from '../game/puzzles';

interface PuzzleModalProps {
  puzzleId: string;
  kind: PuzzleKind;
  levelNumber: number;
  onSolve: (puzzleId: string) => void;
  onTick?: (pitch?: number) => void;
  onClose: () => void;
}

const PAD_COLORS = [
  { name: 'Red', bg: 'bg-[#7a1e26]', active: 'bg-[#ff4d5a] border-white shadow-[0_0_24px_#ff4d5a]', pitch: 0.85 },
  { name: 'Cyan', bg: 'bg-[#124a59]', active: 'bg-[#38e8ff] border-white shadow-[0_0_24px_#38e8ff]', pitch: 1.05 },
  { name: 'Amber', bg: 'bg-[#6e4c14]', active: 'bg-[#ffbe3b] border-white shadow-[0_0_24px_#ffbe3b]', pitch: 1.25 },
  { name: 'Green', bg: 'bg-[#175232]', active: 'bg-[#3eff99] border-white shadow-[0_0_24px_#3eff99]', pitch: 1.48 },
];

const WIRE_STYLES = [
  { name: 'Red', hex: '#ff4d5a', cls: 'border-[#ff4d5a] bg-[#3d1216] text-[#ffb3b8]' },
  { name: 'Cyan', hex: '#38e8ff', cls: 'border-[#38e8ff] bg-[#0e323d] text-[#aef6ff]' },
  { name: 'Amber', hex: '#fbbf24', cls: 'border-[#fbbf24] bg-[#3b2d0c] text-[#ffe59e]' },
  { name: 'Violet', hex: '#c084fc', cls: 'border-[#c084fc] bg-[#2a163d] text-[#ead4ff]' },
];

function buildWavePath(p: FrequencyTarget, width = 340, height = 104): string {
  const midY = height / 2;
  const maxAmp = height * 0.4;
  const pts: string[] = [];
  const steps = 80;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const x = t * width;
    const angle = t * Math.PI * 2 * p.freq + (p.phase / 100) * Math.PI * 2;
    const y = midY - Math.sin(angle) * (p.amp / 100) * maxAmp;
    pts.push(`${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`);
  }
  return pts.join(' ');
}

export function PuzzleModal({
  puzzleId,
  kind,
  levelNumber,
  onSolve,
  onTick,
  onClose,
}: PuzzleModalProps) {
  const seed = useMemo(
    () => levelNumber * 131 + puzzleId.charCodeAt(puzzleId.length - 1) * 17,
    [levelNumber, puzzleId],
  );
  const [solved, setSolved] = useState(false);
  const timersRef = useRef<number[]>([]);

  // 1. Keypad state
  const keypadData = useMemo(() => generateKeypadPuzzle(seed), [seed]);
  const [guessDigits, setGuessDigits] = useState<string>('');
  const [attempts, setAttempts] = useState<Array<{ guess: string; feedback: DigitFeedback[] }>>([]);

  // 2. Circuit state
  const [circuitGrid, setCircuitGrid] = useState<CircuitCell[][]>(() => generateCircuitPuzzle(seed));
  const circuitEval = useMemo(() => evaluateCircuitGrid(circuitGrid), [circuitGrid]);

  // 3. Sequence state
  const sequence = useMemo(() => generateSignalSequence(seed, 4), [seed]);
  const [seqPlaying, setSeqPlaying] = useState(false);
  const [activePad, setActivePad] = useState<number | null>(null);
  const [playerSeq, setPlayerSeq] = useState<number[]>([]);
  const [seqStatus, setSeqStatus] = useState('Watch the signal pattern, then repeat it.');

  // 4. Wire Patch Panel state
  const wireData = useMemo(() => generateWirePatchPuzzle(seed), [seed]);
  const [selectedLeftWire, setSelectedLeftWire] = useState<number | null>(null);
  const [wireConnections, setWireConnections] = useState<Record<number, number>>({});

  // 5. Frequency Tuner state
  const freqTarget = useMemo(() => generateFrequencyPuzzle(seed), [seed]);
  const [freqCurrent, setFreqCurrent] = useState<FrequencyTarget>({ amp: 50, freq: 2.0, phase: 0 });
  const freqEval = useMemo(() => evaluateFrequencyMatch(freqTarget, freqCurrent), [freqTarget, freqCurrent]);

  // 6. Power Matrix (Lights Out) state
  const [lightsGrid, setLightsGrid] = useState<boolean[][]>(() => generateLightsPuzzle(seed));
  const lightsLitCount = lightsGrid.flat().filter(Boolean).length;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      for (const t of timersRef.current) window.clearTimeout(t);
    };
  }, [onClose]);

  const finishSolve = () => {
    if (solved) return;
    setSolved(true);
    const t = window.setTimeout(() => onSolve(puzzleId), 520);
    timersRef.current.push(t);
  };

  // Auto-play sequence pattern when opening Signal Lock
  const playPattern = () => {
    for (const t of timersRef.current) window.clearTimeout(t);
    timersRef.current = [];
    setSeqPlaying(true);
    setPlayerSeq([]);
    setActivePad(null);
    setSeqStatus('Transmitting signal...');
    sequence.forEach((padIdx, i) => {
      const start = window.setTimeout(() => {
        setActivePad(padIdx);
        onTick?.(PAD_COLORS[padIdx].pitch);
      }, 320 + i * 580);
      const end = window.setTimeout(() => {
        setActivePad(null);
      }, 320 + i * 580 + 360);
      timersRef.current.push(start, end);
    });
    const done = window.setTimeout(() => {
      setSeqPlaying(false);
      setSeqStatus('Repeat the 4-pad pattern.');
    }, 320 + sequence.length * 580 + 80);
    timersRef.current.push(done);
  };

  useEffect(() => {
    if (kind === 'sequence') {
      playPattern();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kind, seed]);

  // Keypad handlers
  const pressDigit = (d: string) => {
    if (solved || guessDigits.length >= 4) return;
    onTick?.(0.9 + Number(d) * 0.05);
    setGuessDigits((g) => g + d);
  };

  const submitKeypad = () => {
    if (solved || guessDigits.length !== 4) return;
    const res = evaluateKeypadGuess(keypadData.targetCode, guessDigits);
    setAttempts((prev) => [{ guess: guessDigits, feedback: res.feedback }, ...prev].slice(0, 5));
    setGuessDigits('');
    if (res.solved) {
      finishSolve();
    } else {
      onTick?.(0.62);
    }
  };

  // Circuit handlers
  const rotateCell = (r: number, c: number) => {
    if (solved) return;
    onTick?.(1.1);
    setCircuitGrid((prev) => {
      const next = prev.map((row, ri) =>
        row.map((cell, ci) =>
          ri === r && ci === c ? { ...cell, rotation: (cell.rotation + 1) % 4 } : cell,
        ),
      );
      if (evaluateCircuitGrid(next).solved) finishSolve();
      return next;
    });
  };

  // Sequence handlers
  const pressSeqPad = (padIdx: number) => {
    if (solved || seqPlaying) return;
    setActivePad(padIdx);
    onTick?.(PAD_COLORS[padIdx].pitch);
    const clearT = window.setTimeout(() => setActivePad(null), 190);
    timersRef.current.push(clearT);

    const stepIdx = playerSeq.length;
    if (sequence[stepIdx] !== padIdx) {
      setSeqStatus('Signal mismatch! Replaying pattern...');
      setPlayerSeq([]);
      const replayT = window.setTimeout(playPattern, 650);
      timersRef.current.push(replayT);
      return;
    }

    const nextSeq = [...playerSeq, padIdx];
    setPlayerSeq(nextSeq);
    if (nextSeq.length >= sequence.length) {
      setSeqStatus('Signal matched — terminal unlocked!');
      finishSolve();
    } else {
      setSeqStatus(`Matched ${nextSeq.length}/${sequence.length}`);
    }
  };

  // Wire Patch Panel handlers
  const clickRightSlot = (rightSlot: number) => {
    if (solved || selectedLeftWire === null) return;
    const targetColor = wireData.rightOrder[rightSlot];
    if (targetColor === selectedLeftWire) {
      onTick?.(1.25 + selectedLeftWire * 0.12);
      const next = { ...wireConnections, [selectedLeftWire]: rightSlot };
      setWireConnections(next);
      setSelectedLeftWire(null);
      if (isWirePatchSolved(next, wireData.rightOrder)) finishSolve();
    } else {
      onTick?.(0.55);
      setSelectedLeftWire(null);
    }
  };

  // Frequency Tuner check
  const updateFreqParam = (key: keyof FrequencyTarget, val: number) => {
    if (solved) return;
    const next = { ...freqCurrent, [key]: val };
    setFreqCurrent(next);
    const check = evaluateFrequencyMatch(freqTarget, next);
    if (check.solved) {
      onTick?.(1.55);
      finishSolve();
    }
  };

  // Power Matrix (Lights Out) handler
  const clickLightCell = (r: number, c: number) => {
    if (solved) return;
    onTick?.(1.0 + (r * 3 + c) * 0.04);
    setLightsGrid((prev) => {
      const next = toggleLightsCell(prev, r, c);
      if (isLightsSolved(next)) finishSolve();
      return next;
    });
  };

  const Icon =
    kind === 'keypad'
      ? KeyRound
      : kind === 'circuit'
        ? Cpu
        : kind === 'sequence'
          ? Radio
          : kind === 'wires'
            ? Cable
            : kind === 'frequency'
              ? Waves
              : Grid3x3;

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/82 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={getPuzzleLabel(kind)}
    >
      <div className="w-full max-w-md bg-[#0f1318] border border-[#fb923c]/55 p-6 flex flex-col gap-4 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#e8e6e1]/12 pb-3">
          <div className="flex items-center gap-2.5">
            <div
              className={`w-9 h-9 flex items-center justify-center border ${
                solved
                  ? 'bg-[#123322] border-[#26d975] text-[#5dff9f]'
                  : 'bg-[#2b1a10] border-[#fb923c]/60 text-[#fdba74]'
              }`}
            >
              {solved ? <CheckCircle2 className="w-5 h-5" /> : <Icon className="w-5 h-5" />}
            </div>
            <div>
              <h2 className="font-display text-2xl font-semibold tracking-wide text-[#e8e6e1] leading-none">
                {getPuzzleLabel(kind)}
              </h2>
              <p className="text-[11px] text-[#9096a0] mt-1">
                {solved ? 'Override accepted! Resuming...' : 'Simulation paused while solving · Esc to exit'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close puzzle terminal"
            className="w-8 h-8 flex items-center justify-center border border-[#e8e6e1]/18 text-[#c8ccd2] hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* 1. KEYPAD PUZZLE */}
        {kind === 'keypad' && (
          <div className="flex flex-col gap-3">
            <div className="text-xs text-[#fdba74] bg-[#1e150e] border border-[#fb923c]/30 px-3 py-2">
              Hint: {keypadData.hintClue}
            </div>
            <div className="grid grid-cols-4 gap-2">
              {[0, 1, 2, 3].map((idx) => (
                <div
                  key={idx}
                  className="h-12 flex items-center justify-center bg-[#090b0f] border border-[#e8e6e1]/24 font-mono text-2xl font-bold text-[#e8e6e1]"
                >
                  {guessDigits[idx] ??
                    (keypadData.hintDigits[idx] ? (
                      <span className="text-[#fb923c]/45">{keypadData.hintDigits[idx]}</span>
                    ) : (
                      '·'
                    ))}
                </div>
              ))}
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => pressDigit(d)}
                  className="py-2.5 bg-[#171c24] border border-[#e8e6e1]/16 hover:border-[#fb923c] text-base font-mono font-semibold text-[#e8e6e1] cursor-pointer"
                >
                  {d}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setGuessDigits('')}
                className="py-2.5 bg-[#1f1618] border border-[#e8e6e1]/16 hover:border-[#d92632] text-xs font-semibold text-[#ff9aa0] cursor-pointer"
              >
                CLR
              </button>
              <button
                type="button"
                onClick={() => setGuessDigits((g) => g.slice(0, -1))}
                className="py-2.5 bg-[#171c24] border border-[#e8e6e1]/16 hover:border-[#e8e6e1]/45 text-xs font-semibold text-[#c5c9d0] cursor-pointer"
              >
                DEL
              </button>
              <button
                type="button"
                onClick={submitKeypad}
                disabled={guessDigits.length !== 4 || solved}
                className="py-2.5 bg-[#fb923c] hover:bg-[#ffa959] disabled:opacity-40 text-[#0c0a07] text-xs font-bold uppercase tracking-wide cursor-pointer"
              >
                Enter
              </button>
            </div>
            {attempts.length > 0 && (
              <div className="flex flex-col gap-1.5 pt-2 border-t border-[#e8e6e1]/10">
                <div className="text-[10px] text-[#9096a0] uppercase tracking-wider">
                  Green = Right spot · Amber = Wrong spot
                </div>
                {attempts.map((a, ai) => (
                  <div key={ai} className="grid grid-cols-4 gap-1.5">
                    {a.guess.split('').map((ch, ci) => {
                      const fb = a.feedback[ci];
                      const cls =
                        fb === 'exact'
                          ? 'bg-[#123c27] border-[#26d975] text-[#7dffb3]'
                          : fb === 'present'
                            ? 'bg-[#3d290f] border-[#f5c542] text-[#ffe184]'
                            : 'bg-[#15181e] border-[#e8e6e1]/12 text-[#737982]';
                      return (
                        <div key={ci} className={`py-1 text-center font-mono text-sm font-bold border ${cls}`}>
                          {ch}
                        </div>
                      );
                    })}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* 2. CIRCUIT RELAY PUZZLE */}
        {kind === 'circuit' && (
          <div className="flex flex-col gap-3 items-center">
            <p className="text-xs text-[#c5c9d0] text-center">
              Click conduits to rotate and connect <span className="text-[#fb923c] font-semibold">IN</span> (left) to{' '}
              <span className="text-[#26d975] font-semibold">OUT</span> (right).
            </p>
            <div className="flex items-center gap-2">
              <div className="text-[10px] font-mono font-bold text-[#fb923c] pr-1">IN ▶</div>
              <div className="grid grid-cols-3 gap-1.5 bg-[#090b0f] p-2 border border-[#e8e6e1]/20">
                {circuitGrid.map((row, ri) =>
                  row.map((cell, ci) => {
                    const [n, e, s, w] = getCellOpenings(cell);
                    const lit = circuitEval.poweredKeys.has(`${ri},${ci}`);
                    const stroke = solved ? '#26d975' : lit ? '#38e8ff' : '#6c7380';
                    return (
                      <button
                        key={`${ri}-${ci}`}
                        type="button"
                        onClick={() => rotateCell(ri, ci)}
                        aria-label={`Rotate conduit row ${ri + 1} column ${ci + 1}`}
                        className={`w-20 h-20 flex items-center justify-center border transition-colors cursor-pointer ${
                          solved
                            ? 'bg-[#0c2618] border-[#26d975]/70'
                            : lit
                              ? 'bg-[#0b2029] border-[#38e8ff]/70'
                              : 'bg-[#141820] border-[#e8e6e1]/18 hover:border-[#fb923c]'
                        }`}
                      >
                        <svg viewBox="0 0 64 64" className="w-16 h-16">
                          <circle cx="32" cy="32" r="6" fill={stroke} />
                          {n && <rect x="27" y="0" width="10" height="32" fill={stroke} />}
                          {s && <rect x="27" y="32" width="10" height="32" fill={stroke} />}
                          {w && <rect x="0" y="27" width="32" height="10" fill={stroke} />}
                          {e && <rect x="32" y="27" width="32" height="10" fill={stroke} />}
                        </svg>
                      </button>
                    );
                  }),
                )}
              </div>
              <div className={`text-[10px] font-mono font-bold pl-1 ${solved ? 'text-[#26d975]' : 'text-[#8c929c]'}`}>
                ▶ OUT
              </div>
            </div>
            <button
              type="button"
              onClick={() => setCircuitGrid(generateCircuitPuzzle(seed + Math.floor(Math.random() * 50)))}
              className="flex items-center gap-1.5 text-xs text-[#9096a0] hover:text-[#e8e6e1] cursor-pointer"
            >
              <RotateCw className="w-3.5 h-3.5" /> Reset Board
            </button>
          </div>
        )}

        {/* 3. SIGNAL SEQUENCE PUZZLE */}
        {kind === 'sequence' && (
          <div className="flex flex-col gap-3 items-center">
            <div className="text-xs text-[#fdba74] bg-[#1e150e] border border-[#fb923c]/30 px-3 py-2 w-full text-center">
              {seqStatus}
            </div>
            <div className="grid grid-cols-2 gap-3 w-full max-w-[260px]">
              {PAD_COLORS.map((pad, idx) => {
                const isLit = activePad === idx;
                return (
                  <button
                    key={pad.name}
                    type="button"
                    disabled={seqPlaying || solved}
                    onClick={() => pressSeqPad(idx)}
                    aria-label={`${pad.name} signal pad`}
                    className={`h-24 border-2 transition-all duration-100 cursor-pointer flex items-center justify-center font-mono text-xs font-semibold uppercase tracking-wider text-white ${
                      isLit ? pad.active : `${pad.bg} border-[#e8e6e1]/20 hover:border-white/60`
                    }`}
                  >
                    {pad.name}
                  </button>
                );
              })}
            </div>
            <div className="flex items-center justify-between w-full max-w-[260px] text-xs text-[#9096a0]">
              <span className="font-mono tabular-nums">
                Progress: {playerSeq.length}/{sequence.length}
              </span>
              <button
                type="button"
                disabled={seqPlaying || solved}
                onClick={playPattern}
                className="flex items-center gap-1 text-[#fdba74] hover:text-white disabled:opacity-40 cursor-pointer"
              >
                <RotateCw className="w-3.5 h-3.5" /> Replay
              </button>
            </div>
          </div>
        )}

        {/* 4. WIRE PATCH PANEL */}
        {kind === 'wires' && (
          <div className="flex flex-col gap-3">
            <p className="text-xs text-[#c5c9d0] text-center">
              Select a jack on the left, then click the matching color terminal on the right.
            </p>
            <div className="relative bg-[#090b0f] border border-[#e8e6e1]/18 p-4">
              {/* Live SVG Patch Cables */}
              <svg
                viewBox="0 0 360 220"
                className="absolute inset-0 w-full h-full pointer-events-none"
                preserveAspectRatio="none"
              >
                {Object.entries(wireConnections).map(([leftStr, rightSlot]) => {
                  const leftIdx = Number(leftStr);
                  const y1 = 36 + leftIdx * 50;
                  const y2 = 36 + rightSlot * 50;
                  const color = WIRE_STYLES[leftIdx].hex;
                  return (
                    <path
                      key={leftIdx}
                      d={`M 95 ${y1} C 180 ${y1}, 180 ${y2}, 265 ${y2}`}
                      fill="none"
                      stroke={color}
                      strokeWidth="6"
                      strokeLinecap="round"
                    />
                  );
                })}
              </svg>

              <div className="relative z-10 grid grid-cols-2 gap-x-28 gap-y-3">
                {[0, 1, 2, 3].map((rowIdx) => {
                  const leftStyle = WIRE_STYLES[rowIdx];
                  const leftDone = wireConnections[rowIdx] !== undefined;
                  const leftSelected = selectedLeftWire === rowIdx;

                  const rightColorIdx = wireData.rightOrder[rowIdx];
                  const rightStyle = WIRE_STYLES[rightColorIdx];
                  const rightDone = wireConnections[rightColorIdx] === rowIdx;

                  return (
                    <div key={rowIdx} className="contents">
                      <button
                        type="button"
                        disabled={leftDone || solved}
                        onClick={() => {
                          onTick?.(0.95 + rowIdx * 0.1);
                          setSelectedLeftWire(rowIdx);
                        }}
                        className={`h-10 border-2 font-mono text-[11px] font-bold uppercase tracking-wider cursor-pointer transition-all ${leftStyle.cls} ${
                          leftSelected ? 'ring-2 ring-white scale-[1.03]' : ''
                        } ${leftDone ? 'opacity-90 border-[#26d975]' : 'hover:brightness-125'}`}
                      >
                        {leftStyle.name} {leftDone ? '✓' : '●'}
                      </button>
                      <button
                        type="button"
                        disabled={rightDone || solved}
                        onClick={() => clickRightSlot(rowIdx)}
                        className={`h-10 border-2 font-mono text-[11px] font-bold uppercase tracking-wider cursor-pointer transition-all ${rightStyle.cls} ${
                          rightDone ? 'opacity-90 border-[#26d975]' : 'hover:brightness-125'
                        }`}
                      >
                        {rightDone ? '✓' : '●'} {rightStyle.name}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
            <div className="text-center text-xs font-mono text-[#9096a0]">
              Patched: {Object.keys(wireConnections).length}/4 cables
            </div>
          </div>
        )}

        {/* 5. ANALOG RADIO FREQUENCY TUNER */}
        {kind === 'frequency' && (
          <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between text-xs text-[#c5c9d0]">
              <span>Match the amber target wave with your cyan signal.</span>
              <span
                className={`font-mono font-bold tabular-nums ${
                  freqEval.solved ? 'text-[#5dff9f]' : 'text-[#38e8ff]'
                }`}
              >
                {Math.round(freqEval.accuracy * 100)}%
              </span>
            </div>

            <div className="bg-[#070a0d] border border-[#e8e6e1]/20 p-2">
              <svg viewBox="0 0 340 104" className="w-full h-28 block">
                <line x1="0" y1="52" x2="340" y2="52" stroke="rgba(232,230,225,0.12)" strokeDasharray="4 4" />
                <line x1="170" y1="0" x2="170" y2="104" stroke="rgba(232,230,225,0.08)" />
                <path
                  d={buildWavePath(freqTarget)}
                  fill="none"
                  stroke="#fb923c"
                  strokeOpacity="0.65"
                  strokeWidth="3"
                  strokeDasharray="6 4"
                />
                <path
                  d={buildWavePath(freqCurrent)}
                  fill="none"
                  stroke={freqEval.solved ? '#26d975' : '#38e8ff'}
                  strokeWidth="3"
                />
              </svg>
            </div>

            <div className="flex flex-col gap-2.5 text-xs text-[#c5c9d0]">
              <label className="flex flex-col gap-1">
                <span className="flex justify-between">
                  <span>Amplitude</span>
                  <span className="font-mono tabular-nums">{freqCurrent.amp}</span>
                </span>
                <input
                  type="range"
                  min={20}
                  max={90}
                  step={5}
                  value={freqCurrent.amp}
                  onChange={(e) => updateFreqParam('amp', Number(e.target.value))}
                  className="accent-[#38e8ff]"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="flex justify-between">
                  <span>Frequency</span>
                  <span className="font-mono tabular-nums">{freqCurrent.freq.toFixed(1)} Hz</span>
                </span>
                <input
                  type="range"
                  min={1.0}
                  max={6.0}
                  step={0.5}
                  value={freqCurrent.freq}
                  onChange={(e) => updateFreqParam('freq', Number(e.target.value))}
                  className="accent-[#38e8ff]"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="flex justify-between">
                  <span>Phase Shift</span>
                  <span className="font-mono tabular-nums">{freqCurrent.phase}°</span>
                </span>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={10}
                  value={freqCurrent.phase}
                  onChange={(e) => updateFreqParam('phase', Number(e.target.value))}
                  className="accent-[#38e8ff]"
                />
              </label>
            </div>
          </div>
        )}

        {/* 6. POWER MATRIX (3x3 LIGHTS OUT) */}
        {kind === 'lights' && (
          <div className="flex flex-col gap-3 items-center">
            <p className="text-xs text-[#c5c9d0] text-center">
              Toggling a cell flips it and its adjacent neighbors. Bring all <span className="text-[#5dff9f] font-semibold">9 relays</span> online.
            </p>
            <div className="grid grid-cols-3 gap-2 bg-[#090b0f] p-3 border border-[#e8e6e1]/20">
              {lightsGrid.map((row, ri) =>
                row.map((on, ci) => (
                  <button
                    key={`${ri}-${ci}`}
                    type="button"
                    disabled={solved}
                    onClick={() => clickLightCell(ri, ci)}
                    aria-label={`Toggle relay row ${ri + 1} column ${ci + 1}`}
                    className={`w-20 h-20 border-2 font-mono text-xs font-bold tracking-wider transition-all cursor-pointer ${
                      on
                        ? 'bg-[#123d27] border-[#26d975] text-[#7dffb3] shadow-[0_0_16px_rgba(38,217,117,0.3)]'
                        : 'bg-[#181c23] border-[#e8e6e1]/18 text-[#6c7380] hover:border-[#fb923c]'
                    }`}
                  >
                    {on ? 'ON' : 'OFF'}
                  </button>
                )),
              )}
            </div>
            <div className="flex items-center justify-between w-full max-w-[264px] text-xs text-[#9096a0]">
              <span className="font-mono tabular-nums">Online: {lightsLitCount}/9</span>
              <button
                type="button"
                onClick={() => setLightsGrid(generateLightsPuzzle(seed))}
                className="flex items-center gap-1 hover:text-[#e8e6e1] cursor-pointer"
              >
                <RotateCw className="w-3.5 h-3.5" /> Reset
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
