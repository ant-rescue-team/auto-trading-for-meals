'use client';

import React, { useEffect, useRef, useState } from 'react';

interface MiniGameModalProps {
  onClose: () => void;
}

interface Obstacle {
  x: number;
  y: number;
  width: number;
  height: number;
  type: 'GROUND' | 'FLYING';
  passed: boolean;
}

interface Coin {
  x: number;
  y: number;
  width: number;
  height: number;
  collected: boolean;
}

export const MiniGameModal: React.FC<MiniGameModalProps> = ({ onClose }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const requestRef = useRef<number>(0);

  const [gameState, setGameState] = useState<'START' | 'PLAYING' | 'GAMEOVER'>('START');
  const [score, setScore] = useState(0);
  const [money, setMoney] = useState(0);

  // Images
  const playerImgRef = useRef<HTMLImageElement | null>(null);
  const coinImgRef = useRef<HTMLImageElement | null>(null);
  const obsImgRef = useRef<HTMLImageElement | null>(null);

  useEffect(() => {
    // Load images
    const pImg = new Image();
    pImg.src = '/assets/박밥벌.png';
    playerImgRef.current = pImg;
    const cImg = new Image();
    cImg.src = '/assets/돈.png';
    coinImgRef.current = cImg;
    const oImg = new Image();
    oImg.src = '/assets/포.png';
    obsImgRef.current = oImg;
  }, []);

  // Game Engine State
  const gameRef = useRef({
    state: 'START' as 'START' | 'PLAYING' | 'GAMEOVER',
    speed: 5,
    frame: 0,
    score: 0,
    money: 0,
    player: {
      x: 50,
      y: 0,
      width: 120,
      height: 120,
      normalHeight: 120,
      slideHeight: 60,
      dy: 0,
      gravity: 0.4,
      jumpForce: -14,
      isGrounded: true,
      isSliding: false,
    },
    obstacles: [] as Obstacle[],
    coins: [] as Coin[],
    groundY: 450, // Y coordinate of ground
  });

  const startGame = () => {
    const g = gameRef.current;
    g.state = 'PLAYING';
    g.speed = 6;
    g.score = 0;
    g.money = 0;
    g.frame = 0;
    g.player.y = g.groundY - g.player.normalHeight;
    g.player.dy = 0;
    g.player.isSliding = false;
    g.obstacles = [];
    g.coins = [];
    setScore(0);
    setMoney(0);
    setGameState('PLAYING');

    // Start loop if not already running
    if (requestRef.current) cancelAnimationFrame(requestRef.current);
    requestRef.current = requestAnimationFrame(update);
  };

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

  const update = () => {
    const g = gameRef.current;
    if (g.state !== 'PLAYING') return;

    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    g.frame++;

    // 1. Difficulty increase
    if (g.frame % 300 === 0) {
      g.speed += 0.5;
    }

    // 2. Score update
    if (g.frame % 5 === 0) {
      g.score += 1;
      setScore(g.score + g.money * 50); // Money is worth 50 points
    }

    // 3. Player physics
    if (!g.player.isGrounded) {
      g.player.dy += g.player.gravity;
      g.player.y += g.player.dy;
    }

    // Check ground collision
    const currentHeight = g.player.isSliding ? g.player.slideHeight : g.player.normalHeight;
    if (g.player.y + currentHeight >= g.groundY) {
      g.player.y = g.groundY - currentHeight;
      g.player.dy = 0;
      g.player.isGrounded = true;
    } else {
      g.player.isGrounded = false;
    }

    // 4. Entity Spawning
    // Spawn Obstacles
    if (g.frame % Math.max(60, 120 - Math.floor(g.speed * 2)) === 0) {
      // eslint-disable-next-line react-hooks/purity
      if (Math.random() > 0.3) {
        // Ground obstacle
        g.obstacles.push({
          x: canvas.width,
          y: g.groundY - 200,
          width: 160,
          height: 200,
          type: 'GROUND',
          passed: false,
        });
      } else {
        // Flying obstacle (needs sliding)
        g.obstacles.push({
          x: canvas.width,
          y: g.groundY - 200, // 높이를 낮춰서 슬라이딩 안 하면 머리에 맞게 재조정
          width: 200,
          height: 160,
          type: 'FLYING',
          passed: false,
        });
      }
    }

    // Spawn Coins
    // eslint-disable-next-line react-hooks/purity
    if (g.frame % 45 === 0 && Math.random() > 0.3) {
      // eslint-disable-next-line react-hooks/purity
      const isHigh = Math.random() > 0.5;
      g.coins.push({
        x: canvas.width + 50,
        y: isHigh ? g.groundY - 240 : g.groundY - 120,
        width: 120,
        height: 120,
        collected: false,
      });
    }

    // 5. Entity Updates & Collision
    // Obstacles
    for (let i = g.obstacles.length - 1; i >= 0; i--) {
      const obs = g.obstacles[i];
      obs.x -= g.speed;

      // Collision AABB - 여백(히트박스) 대폭 축소
      const pPx = g.player.isSliding ? 45 : 35; // 슬라이딩 시 좌우 히트박스도 극단적으로 줄임
      const pPy = g.player.isSliding ? 15 : 30; // 슬라이딩 높이 축소
      const oPx = 45;
      const oPy = 45;

      if (
        g.player.x + pPx < obs.x + obs.width - oPx &&
        g.player.x + g.player.width - pPx > obs.x + oPx &&
        g.player.y + pPy < obs.y + obs.height - oPy &&
        g.player.y + currentHeight - pPy > obs.y + oPy
      ) {
        g.state = 'GAMEOVER';
        setGameState('GAMEOVER');
        return;
      }

      if (obs.x + obs.width < 0) {
        g.obstacles.splice(i, 1);
      }
    }

    // Coins
    for (let i = g.coins.length - 1; i >= 0; i--) {
      const coin = g.coins[i];
      coin.x -= g.speed;

      const cPx = 35;
      const cPy = 25;
      const pPx = g.player.isSliding ? 45 : 35;
      const pPy = g.player.isSliding ? 15 : 30;

      if (
        !coin.collected &&
        g.player.x + pPx < coin.x + coin.width - cPx &&
        g.player.x + g.player.width - pPx > coin.x + cPx &&
        g.player.y + pPy < coin.y + coin.height - cPy &&
        g.player.y + currentHeight - pPy > coin.y + cPy
      ) {
        coin.collected = true;
        g.money += 1;
        setMoney(g.money);
        // add bonus score immediately
        setScore(g.score + g.money * 50);
      }

      if (coin.x + coin.width < 0 || coin.collected) {
        g.coins.splice(i, 1);
      }
    }

    // 6. Draw
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Draw ground
    ctx.fillStyle = '#654321';
    ctx.fillRect(0, g.groundY, canvas.width, canvas.height - g.groundY);
    ctx.fillStyle = '#8B4513';
    ctx.fillRect(0, g.groundY, canvas.width, 10);

    // Draw mountains background (parallax)
    ctx.fillStyle = '#A0C4FF';
    ctx.beginPath();
    ctx.moveTo(0 - ((g.frame * 0.5) % 800), g.groundY);
    ctx.lineTo(200 - ((g.frame * 0.5) % 800), g.groundY - 200);
    ctx.lineTo(400 - ((g.frame * 0.5) % 800), g.groundY);
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(400 - ((g.frame * 0.5) % 800), g.groundY);
    ctx.lineTo(600 - ((g.frame * 0.5) % 800), g.groundY - 150);
    ctx.lineTo(800 - ((g.frame * 0.5) % 800), g.groundY);
    ctx.fill();

    // Loop background
    ctx.beginPath();
    ctx.moveTo(800 - ((g.frame * 0.5) % 800), g.groundY);
    ctx.lineTo(1000 - ((g.frame * 0.5) % 800), g.groundY - 200);
    ctx.lineTo(1200 - ((g.frame * 0.5) % 800), g.groundY);
    ctx.fill();

    // Draw Coins
    g.coins.forEach((c) => {
      if (!c.collected && coinImgRef.current && coinImgRef.current.complete) {
        ctx.drawImage(coinImgRef.current, c.x, c.y, c.width, c.height);
      } else if (!c.collected) {
        drawRoundedRect(ctx, c.x, c.y, c.width, c.height, 15, '#FFD700');
      }
    });

    // Draw Obstacles
    g.obstacles.forEach((o) => {
      if (obsImgRef.current && obsImgRef.current.complete) {
        ctx.save();
        // 포 방향 반전 (Flip horizontally)
        ctx.translate(o.x + o.width / 2, o.y + o.height / 2);
        ctx.scale(-1, 1);
        ctx.drawImage(obsImgRef.current, -o.width / 2, -o.height / 2, o.width, o.height);
        ctx.restore();
      } else {
        ctx.fillStyle = o.type === 'FLYING' ? '#FF4500' : '#8B0000';
        ctx.fillRect(o.x, o.y, o.width, o.height);
      }
    });

    // Draw Player
    if (playerImgRef.current && playerImgRef.current.complete) {
      ctx.drawImage(playerImgRef.current, g.player.x, g.player.y, g.player.width, currentHeight);
    } else {
      drawRoundedRect(ctx, g.player.x, g.player.y, g.player.width, currentHeight, 10, '#4682B4');
    }

    requestRef.current = requestAnimationFrame(update);
  };

  useEffect(() => {
    return () => {
      if (requestRef.current) cancelAnimationFrame(requestRef.current);
    };
  }, []);

  // Handle Controls
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const g = gameRef.current;
      if (g.state !== 'PLAYING') return;

      if (
        (e.code === 'Space' || e.code === 'ArrowUp') &&
        g.player.isGrounded &&
        !g.player.isSliding
      ) {
        e.preventDefault();
        g.player.dy = g.player.jumpForce;
        g.player.isGrounded = false;
      }

      if (e.code === 'ArrowDown') {
        e.preventDefault();

        // 점프 중(공중)일 때 빠르게 내려오기 (Fast Fall)
        if (!g.player.isGrounded) {
          g.player.dy += 25; // 순간적인 강한 하강 속도 부여
        } else if (!g.player.isSliding) {
          // 지상일 경우 슬라이딩
          g.player.isSliding = true;
          g.player.y = g.groundY - g.player.slideHeight;
        }
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      const g = gameRef.current;
      if (g.state !== 'PLAYING') return;

      if (e.code === 'ArrowDown') {
        g.player.isSliding = false;
        if (g.player.isGrounded) {
          g.player.y = g.groundY - g.player.normalHeight;
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, []);

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/80 backdrop-blur-sm">
      <div className="relative flex h-[600px] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border-4 border-[var(--color-oatmeal-brown)] bg-sky-100 shadow-2xl">
        {/* Game UI Header */}
        <div className="absolute top-0 z-10 flex w-full items-center justify-between p-6">
          <h2 className="text-3xl font-black tracking-wider text-[var(--color-oatmeal-brown)] drop-shadow-sm">
            박밥벌의 밥벌러가는 모험!!
          </h2>
          <div className="flex items-center gap-6">
            <div className="rounded-full border-2 border-orange-200 bg-white/90 px-4 py-2 text-xl font-bold text-amber-600 shadow-inner">
              돈: {money}
            </div>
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

        {/* Game Canvas Container */}
        <div className="relative w-full flex-1">
          <canvas
            ref={canvasRef}
            width={896} // max-w-4xl is 896px
            height={600}
            className="block h-full w-full"
          />

          {gameState === 'START' && (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/40 backdrop-blur-sm">
              <div className="max-w-md rounded-2xl border-4 border-orange-300 bg-white p-8 text-center shadow-2xl">
                <h3 className="mb-4 text-2xl font-bold">게임 방법</h3>
                <ul className="mb-6 ml-6 list-disc space-y-2 text-left text-lg text-gray-700">
                  <li>
                    <strong>[Space]</strong> 또는 <strong>[방향키 위]</strong> : 점프하여
                    &apos;포&apos; 피하기
                  </li>
                  <li>
                    <strong>[방향키 아래]</strong> : 슬라이딩하여 공중 &apos;포&apos; 피하기
                  </li>
                  <li>
                    나타나는 <strong>돈</strong>을 최대한 많이 획득하세요!
                  </li>
                  <li>오래 달릴수록 속도가 빨라지고 점수가 올라갑니다.</li>
                </ul>
                <button
                  onClick={startGame}
                  className="w-full rounded-xl bg-[var(--color-oatmeal-brown)] py-4 text-xl font-black text-white shadow-lg transition-colors hover:bg-orange-800"
                >
                  게임 시작!
                </button>
              </div>
            </div>
          )}

          {gameState === 'GAMEOVER' && (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-red-900/60 backdrop-blur-sm">
              <div className="transform animate-bounce rounded-2xl border-4 border-red-500 bg-white p-8 text-center shadow-2xl">
                <h3 className="mb-2 text-4xl font-black text-red-600">게임 오버!</h3>
                <p className="mb-6 text-2xl font-bold text-gray-800">최종 점수: {score}점</p>
                <div className="flex gap-4">
                  <button
                    onClick={startGame}
                    className="flex-1 rounded-xl bg-[var(--color-oatmeal-brown)] px-6 py-3 text-xl font-bold text-white transition-colors hover:bg-orange-800"
                  >
                    다시 하기
                  </button>
                  <button
                    onClick={onClose}
                    className="flex-1 rounded-xl bg-gray-600 px-6 py-3 text-xl font-bold text-white transition-colors hover:bg-gray-700"
                  >
                    그만하기
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
