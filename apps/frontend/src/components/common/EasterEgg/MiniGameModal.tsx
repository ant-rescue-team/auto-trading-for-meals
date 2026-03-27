'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  createMiniGameRanking,
  getMiniGameRankings,
  type MiniGameRankingResponse,
} from '@/domains/minigame/api/minigameApi';

interface MiniGameModalProps {
  onClose: () => void;
}

interface PillarPair {
  x: number;
  width: number;
  gapY: number;
  gapHeight: number;
  passed: boolean;
}

const CANVAS_WIDTH = 896;
const CANVAS_HEIGHT = 600;

export const MiniGameModal: React.FC<MiniGameModalProps> = ({ onClose }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const requestRef = useRef<number>(0);
  const startGameRef = useRef<() => void>(() => {});
  const flapRef = useRef<() => void>(() => {});

  const [gameState, setGameState] = useState<'START' | 'PLAYING' | 'GAMEOVER'>('START');
  const [score, setScore] = useState(0);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [isAwaitingStart, setIsAwaitingStart] = useState(false);
  const [isAutoSavingScore, setIsAutoSavingScore] = useState(false);
  const [hasTriedAutoSave, setHasTriedAutoSave] = useState(false);

  const [rankings, setRankings] = useState<MiniGameRankingResponse[]>([]);
  const [isRankingOpen, setIsRankingOpen] = useState(false);
  const [isLoadingRankings, setIsLoadingRankings] = useState(false);

  const playerImgRef = useRef<HTMLImageElement | null>(null);

  useEffect(() => {
    const pImg = new Image();
    pImg.src = '/assets/bobborypark.png';
    playerImgRef.current = pImg;
  }, []);

  const gameRef = useRef({
    state: 'START' as 'START' | 'PLAYING' | 'GAMEOVER',
    speed: 4.2,
    frame: 0,
    score: 0,
    lastSpawnFrame: 0,
    hasStartedMotion: false,
    player: {
      x: 170,
      y: 250,
      width: 96,
      height: 84,
      dy: 0,
      gravity: 0.240975,
      flapForce: -7.2,
    },
    pillars: [] as PillarPair[],
  });

  const drawRoundedRect = (
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    r: number,
    color: string,
  ) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.fill();
  };

  const intersects = (
    ax: number,
    ay: number,
    aw: number,
    ah: number,
    bx: number,
    by: number,
    bw: number,
    bh: number,
  ) => {
    return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
  };

  const drawBackground = (
    ctx: CanvasRenderingContext2D,
    frame: number,
    width: number,
    height: number,
  ) => {
    const sky = ctx.createLinearGradient(0, 0, 0, height);
    sky.addColorStop(0, '#9EDBFF');
    sky.addColorStop(1, '#DDF5FF');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, width, height);

    const cloudOffset = (frame * 0.45) % (width + 220);
    drawRoundedRect(ctx, width - cloudOffset, 90, 130, 48, 24, 'rgba(255, 255, 255, 0.72)');
    drawRoundedRect(ctx, width - cloudOffset + 35, 62, 100, 44, 22, 'rgba(255, 255, 255, 0.72)');
    drawRoundedRect(
      ctx,
      width - ((cloudOffset + 280) % (width + 220)),
      170,
      160,
      54,
      25,
      'rgba(255, 255, 255, 0.62)',
    );
  };

  const drawScene = (ctx: CanvasRenderingContext2D, canvas: HTMLCanvasElement) => {
    const g = gameRef.current;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    drawBackground(ctx, g.frame, canvas.width, canvas.height);

    g.pillars.forEach((pillar) => {
      const topHeight = pillar.gapY;
      const bottomY = pillar.gapY + pillar.gapHeight;
      const bottomHeight = canvas.height - bottomY;

      // top pillar: blue
      ctx.fillStyle = '#2563EB';
      ctx.fillRect(pillar.x, 0, pillar.width, topHeight);
      ctx.fillStyle = '#1D4ED8';
      ctx.fillRect(pillar.x - 6, topHeight - 18, pillar.width + 12, 18);

      // bottom pillar: red
      ctx.fillStyle = '#DC2626';
      ctx.fillRect(pillar.x, bottomY, pillar.width, bottomHeight);
      ctx.fillStyle = '#B91C1C';
      ctx.fillRect(pillar.x - 6, bottomY, pillar.width + 12, 18);
    });

    if (playerImgRef.current && playerImgRef.current.complete) {
      ctx.drawImage(playerImgRef.current, g.player.x, g.player.y, g.player.width, g.player.height);
    } else {
      drawRoundedRect(ctx, g.player.x, g.player.y, g.player.width, g.player.height, 14, '#F59E0B');
    }

    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.25)';
    ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
    ctx.textAlign = 'center';
    ctx.font = 'bold 56px Pretendard, sans-serif';
    ctx.strokeText(String(g.score), canvas.width / 2, 82);
    ctx.fillText(String(g.score), canvas.width / 2, 82);
  };

  const endGame = () => {
    const g = gameRef.current;
    if (g.state === 'GAMEOVER') return;
    g.state = 'GAMEOVER';
    g.hasStartedMotion = false;
    setIsAwaitingStart(false);
    setGameState('GAMEOVER');
  };

  const spawnPillar = (canvasHeight: number): PillarPair => {
    const gapHeight = 209;
    const topMargin = 77;
    const bottomMargin = 77;
    const minGapY = topMargin;
    const maxGapY = canvasHeight - gapHeight - bottomMargin;

    return {
      x: CANVAS_WIDTH + 24,
      width: 79,
      gapY: minGapY + Math.random() * (maxGapY - minGapY),
      gapHeight,
      passed: false,
    };
  };

  const update = () => {
    const g = gameRef.current;
    if (g.state !== 'PLAYING') return;

    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    g.frame++;

    if (g.hasStartedMotion) {
      if (g.frame % 720 === 0) {
        g.speed = Math.min(g.speed + 0.2, 7);
      }

      g.player.dy += g.player.gravity;
      g.player.dy = Math.min(g.player.dy, 12);
      g.player.y += g.player.dy;

      if (g.player.y <= 0) {
        g.player.y = 0;
        endGame();
        drawScene(ctx, canvas);
        return;
      }
      if (g.player.y + g.player.height >= canvas.height) {
        g.player.y = canvas.height - g.player.height;
        endGame();
        drawScene(ctx, canvas);
        return;
      }

      const spawnInterval = Math.max(92, 130 - Math.floor(g.speed * 4));
      if (g.frame - g.lastSpawnFrame >= spawnInterval) {
        g.pillars.push(spawnPillar(canvas.height));
        g.lastSpawnFrame = g.frame;
      }

      const pPx = 16;
      const pPy = 12;
      for (let i = g.pillars.length - 1; i >= 0; i--) {
        const pillar = g.pillars[i];
        pillar.x -= g.speed;

        const topHeight = pillar.gapY;
        const bottomY = pillar.gapY + pillar.gapHeight;
        const bottomHeight = canvas.height - bottomY;

        const hitTop = intersects(
          g.player.x + pPx,
          g.player.y + pPy,
          g.player.width - pPx * 2,
          g.player.height - pPy * 2,
          pillar.x,
          0,
          pillar.width,
          topHeight,
        );
        const hitBottom = intersects(
          g.player.x + pPx,
          g.player.y + pPy,
          g.player.width - pPx * 2,
          g.player.height - pPy * 2,
          pillar.x,
          bottomY,
          pillar.width,
          bottomHeight,
        );

        if (hitTop || hitBottom) {
          endGame();
          drawScene(ctx, canvas);
          return;
        }

        if (!pillar.passed && pillar.x + pillar.width < g.player.x) {
          pillar.passed = true;
          g.score += 1;
          setScore(g.score);
        }

        if (pillar.x + pillar.width < -20) {
          g.pillars.splice(i, 1);
        }
      }
    }

    drawScene(ctx, canvas);
    requestRef.current = requestAnimationFrame(update);
  };

  const startGame = () => {
    const g = gameRef.current;
    g.state = 'PLAYING';
    g.speed = 4.2;
    g.frame = 0;
    g.score = 0;
    g.lastSpawnFrame = 0;
    g.hasStartedMotion = false;
    g.player.y = 250;
    g.player.dy = 0;
    g.pillars = [];

    setScore(0);
    setStatusMessage(null);
    setIsAwaitingStart(true);
    setHasTriedAutoSave(false);
    setIsAutoSavingScore(false);
    setGameState('PLAYING');

    if (requestRef.current) cancelAnimationFrame(requestRef.current);
    requestRef.current = requestAnimationFrame(update);
  };

  const flap = () => {
    const g = gameRef.current;
    if (g.state === 'GAMEOVER') return;

    if (g.state === 'START') {
      startGame();
      const startedGame = gameRef.current;
      startedGame.hasStartedMotion = true;
      startedGame.player.dy = startedGame.player.flapForce;
      setIsAwaitingStart(false);
      return;
    }

    if (g.state === 'PLAYING') {
      if (!g.hasStartedMotion) {
        g.hasStartedMotion = true;
        setIsAwaitingStart(false);
      }
      g.player.dy = g.player.flapForce;
    }
  };

  startGameRef.current = startGame;
  flapRef.current = flap;

  const loadRankings = async () => {
    setIsLoadingRankings(true);
    try {
      const response = await getMiniGameRankings(10);
      setRankings(response);
    } catch (error) {
      console.error(error);
      setStatusMessage('순위를 불러오지 못했어요. 잠시 후 다시 시도해 주세요.');
    } finally {
      setIsLoadingRankings(false);
    }
  };

  const openRanking = async () => {
    setIsRankingOpen(true);
    await loadRankings();
  };

  useEffect(() => {
    return () => {
      if (requestRef.current) cancelAnimationFrame(requestRef.current);
    };
  }, []);

  useEffect(() => {
    if (gameState !== 'GAMEOVER' || hasTriedAutoSave || score <= 0) {
      return;
    }

    let isCancelled = false;
    let isTimedOut = false;
    let timeoutId: ReturnType<typeof setTimeout> | null = null;

    const saveScoreIfNewRecord = async () => {
      setHasTriedAutoSave(true);
      setIsAutoSavingScore(true);
      timeoutId = setTimeout(() => {
        if (isCancelled) return;
        isTimedOut = true;
        setIsAutoSavingScore(false);
        setStatusMessage('자동 저장이 지연되어 중단했어요. 잠시 후 다시 시도해 주세요.');
      }, 8000);
      try {
        const result = await createMiniGameRanking({ score });
        if (isCancelled || isTimedOut) return;

        if (result.newRecord) {
          setStatusMessage(`신기록 ${result.bestScore}점! 자동 저장됐어요.`);
          void loadRankings();
        } else {
          setStatusMessage(`신기록이 아니어서 저장하지 않았어요. 최고 점수: ${result.bestScore}점`);
        }
      } catch (error) {
        if (!isCancelled && !isTimedOut) {
          console.error(error);
          setStatusMessage('자동 저장에 실패했어요. 로그인 상태를 확인해 주세요.');
        }
      } finally {
        if (timeoutId) {
          clearTimeout(timeoutId);
        }
        if (!isCancelled && !isTimedOut) {
          setIsAutoSavingScore(false);
        }
      }
    };

    void saveScoreIfNewRecord();

    return () => {
      isCancelled = true;
      if (timeoutId) {
        clearTimeout(timeoutId);
      }
    };
  }, [gameState, hasTriedAutoSave, score]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const g = gameRef.current;

      if (g.state === 'GAMEOVER' && e.code === 'Space') {
        e.preventDefault();
        startGameRef.current();
        return;
      }

      if (e.code === 'Space' || e.code === 'ArrowUp') {
        e.preventDefault();
        flapRef.current();
      }

      if (e.code === 'Enter' && g.state === 'GAMEOVER') {
        e.preventDefault();
        startGameRef.current();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/80 backdrop-blur-sm">
      <div className="relative flex h-[600px] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border-4 border-[var(--color-oatmeal-brown)] bg-sky-100 shadow-2xl">
        <div className="absolute top-0 z-10 flex w-full items-center justify-between p-6">
          <h2 className="text-3xl font-black tracking-wider text-[var(--color-oatmeal-brown)] drop-shadow-sm">
            박밥벌의 플래피버드
          </h2>
          <div className="flex items-center gap-6">
            <div className="rounded-full border-2 border-blue-200 bg-white/90 px-4 py-2 text-xl font-bold text-blue-700 shadow-inner">
              점수: {score}
            </div>
            <button
              onClick={onClose}
              className="ml-4 flex h-12 w-12 items-center justify-center rounded-full bg-red-500 text-xl font-bold text-white shadow-lg transition-colors hover:bg-red-600"
            >
              ✕
            </button>
          </div>
        </div>

        <div className="relative w-full flex-1">
          <canvas
            ref={canvasRef}
            width={CANVAS_WIDTH}
            height={CANVAS_HEIGHT}
            className="block h-full w-full"
            onMouseDown={flap}
            onTouchStart={flap}
          />

          {gameState === 'START' && (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/40 backdrop-blur-sm">
              <div className="max-w-md rounded-2xl border-4 border-orange-300 bg-white p-8 text-center shadow-2xl">
                <h3 className="mb-4 text-2xl font-bold">게임 방법</h3>
                <ul className="mb-6 ml-6 list-disc space-y-2 text-left text-lg text-gray-700">
                  <li>
                    <strong>게임 시작</strong> 버튼을 누른 뒤 <strong>[Space]</strong>를 눌러
                    출발하세요.
                  </li>
                  <li>
                    진행 중에는 <strong>[Space]</strong> 또는 <strong>[방향키 위]</strong>로
                    날갯짓합니다.
                  </li>
                  <li>
                    위에서 내려오는 <strong className="text-blue-700">파란 기둥</strong>과 아래에서
                    올라오는 <strong className="text-red-700">빨간 기둥</strong> 사이를 통과하세요.
                  </li>
                  <li>천장/바닥/기둥에 닿으면 게임 오버입니다.</li>
                </ul>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    onClick={startGame}
                    className="w-full rounded-xl bg-[var(--color-oatmeal-brown)] py-4 text-xl font-black text-white shadow-lg transition-colors hover:bg-orange-800"
                  >
                    게임 시작!
                  </button>
                  <button
                    onClick={() => {
                      void openRanking();
                    }}
                    className="w-full rounded-xl border-2 border-[var(--color-oatmeal-brown)] bg-white py-4 text-xl font-black text-[var(--color-oatmeal-brown)] shadow-lg transition-colors hover:bg-orange-50"
                  >
                    순위 보기
                  </button>
                </div>
              </div>
            </div>
          )}

          {gameState === 'PLAYING' && isAwaitingStart && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
              <p className="rounded-full bg-black/55 px-7 py-3 text-2xl font-black text-white">
                [Space]를 눌러 출발!
              </p>
            </div>
          )}

          {gameState === 'GAMEOVER' && (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-red-900/60 backdrop-blur-sm">
              <div className="w-full max-w-lg rounded-2xl border-4 border-red-500 bg-white p-8 text-center shadow-2xl">
                <h3 className="mb-2 text-4xl font-black text-red-600">게임 오버!</h3>
                <p className="mb-4 text-2xl font-bold text-gray-800">최종 점수: {score}점</p>
                <p className="mb-4 text-sm font-semibold text-gray-600">
                  신기록이면 오트밀 계정 닉네임으로 자동 저장됩니다.
                </p>

                <div className="mb-4">
                  {isAutoSavingScore ? (
                    <p className="text-sm font-semibold text-blue-700">
                      신기록 자동 저장 확인 중...
                    </p>
                  ) : (
                    statusMessage && (
                      <p className="text-sm font-semibold text-gray-700">{statusMessage}</p>
                    )
                  )}
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <button
                    onClick={startGame}
                    className="rounded-xl bg-[var(--color-oatmeal-brown)] px-4 py-3 text-lg font-bold text-white transition-colors hover:bg-orange-800"
                  >
                    다시 하기
                  </button>
                  <button
                    onClick={() => {
                      void openRanking();
                    }}
                    className="rounded-xl bg-blue-600 px-4 py-3 text-lg font-bold text-white transition-colors hover:bg-blue-700"
                  >
                    순위 보기
                  </button>
                  <button
                    onClick={onClose}
                    className="rounded-xl bg-gray-600 px-4 py-3 text-lg font-bold text-white transition-colors hover:bg-gray-700"
                  >
                    그만하기
                  </button>
                </div>
              </div>
            </div>
          )}

          {isRankingOpen && (
            <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/55 p-6">
              <div className="w-full max-w-xl rounded-2xl border-4 border-blue-300 bg-white p-6 shadow-2xl">
                <div className="mb-4 flex items-center justify-between">
                  <h4 className="text-2xl font-black text-blue-800">미니게임 TOP 10</h4>
                  <button
                    onClick={() => setIsRankingOpen(false)}
                    className="rounded-full bg-gray-200 px-3 py-1 text-lg font-black text-gray-700 hover:bg-gray-300"
                  >
                    ✕
                  </button>
                </div>

                {isLoadingRankings ? (
                  <p className="py-8 text-center text-lg font-semibold text-gray-600">
                    순위를 불러오는 중...
                  </p>
                ) : rankings.length === 0 ? (
                  <p className="py-8 text-center text-lg font-semibold text-gray-600">
                    아직 저장된 기록이 없습니다.
                  </p>
                ) : (
                  <ol className="space-y-2">
                    {rankings.map((item, index) => (
                      <li
                        key={item.id}
                        className="flex items-center justify-between rounded-lg border-2 border-gray-200 px-4 py-3"
                      >
                        <div className="flex items-center gap-3">
                          <span className="w-8 text-xl font-black text-blue-700">{index + 1}</span>
                          <span className="text-lg font-bold text-gray-800">{item.nickname}</span>
                        </div>
                        <span className="text-xl font-black text-red-600">{item.score}점</span>
                      </li>
                    ))}
                  </ol>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
