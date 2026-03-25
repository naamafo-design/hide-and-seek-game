import { useRef, useEffect, useState, useCallback } from "react";

export default function GameCanvas({
  role,
  turnRole,
  isHider,
  isGuesser,
  gameState,
  baseImage,
  placedStickers,
  newSticker,
  selectedSticker,
  setSelectedSticker,
  guessResult,
  stickers,
  onImageUpload,
  onStickerPlace,
  onReveal,
  onGuess,
  onNextRound,
  roundCount,
  connected,
  roomId,
  shareUrl,
}) {
  const canvasRef = useRef(null);
  const fileInputRef = useRef(null);
  const [imgObj, setImgObj] = useState(null);
  const [canvasSize, setCanvasSize] = useState({ w: 600, h: 400 });
  const [hoverPos, setHoverPos] = useState(null);
  const [wrongFlash, setWrongFlash] = useState(false);

  // Load image into Image object
  useEffect(() => {
    if (!baseImage) { setImgObj(null); return; }
    const img = new Image();
    img.onload = () => setImgObj(img);
    img.src = baseImage;
  }, [baseImage]);

  // Resize canvas to container
  useEffect(() => {
    const updateSize = () => {
      const container = canvasRef.current?.parentElement;
      if (!container) return;
      const w = Math.min(container.clientWidth - 16, 700);
      const h = Math.round(w * 0.6);
      setCanvasSize({ w, h });
    };
    updateSize();
    window.addEventListener("resize", updateSize);
    return () => window.removeEventListener("resize", updateSize);
  }, []);

  // Draw canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Background
    ctx.fillStyle = "#f0f4ff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    if (imgObj) {
      // Draw image fitting canvas
      const scale = Math.min(canvas.width / imgObj.width, canvas.height / imgObj.height);
      const iw = imgObj.width * scale;
      const ih = imgObj.height * scale;
      const ix = (canvas.width - iw) / 2;
      const iy = (canvas.height - ih) / 2;
      ctx.drawImage(imgObj, ix, iy, iw, ih);
    } else {
      // Placeholder
      ctx.fillStyle = "#c7d2fe";
      ctx.font = "20px Arial";
      ctx.textAlign = "center";
      ctx.fillText("📷 העלה/י תמונה להתחיל", canvas.width / 2, canvas.height / 2);
    }

    // Draw all stickers (except newSticker which is hidden from guesser until reveal)
    const stickersToShow =
      isGuesser && (gameState === "waiting" || gameState === "placing")
        ? placedStickers.filter((s) => s.key !== newSticker?.key)
        : placedStickers;

    stickersToShow.forEach((s) => {
      ctx.font = `${Math.round(canvasSize.w * 0.07)}px Arial`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(s.emoji, s.x, s.y);
    });

    // Hover ghost for hider placing sticker
    if (isHider && gameState === "placing" && selectedSticker && hoverPos) {
      const sticker = stickers.find((s) => s.id === selectedSticker);
      ctx.globalAlpha = 0.5;
      ctx.font = `${Math.round(canvasSize.w * 0.07)}px Arial`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(sticker.emoji, hoverPos.x, hoverPos.y);
      ctx.globalAlpha = 1;
    }

    // If guesser and in "guessing" phase: show hint circle on wrong flash
    if (wrongFlash && gameState === "guessing") {
      ctx.strokeStyle = "#FF6B6B";
      ctx.lineWidth = 3;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.arc(canvas.width / 2, canvas.height / 2, 80, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // On correct guess — highlight the found sticker
    if (guessResult === "correct" && newSticker) {
      ctx.strokeStyle = "#4ECDC4";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(newSticker.x, newSticker.y, 44, 0, Math.PI * 2);
      ctx.stroke();
      // glow
      ctx.shadowColor = "#4ECDC4";
      ctx.shadowBlur = 20;
      ctx.font = `${Math.round(canvasSize.w * 0.08)}px Arial`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(newSticker.emoji, newSticker.x, newSticker.y);
      ctx.shadowBlur = 0;
    }
  }, [imgObj, placedStickers, newSticker, isGuesser, isHider, gameState, selectedSticker, hoverPos, guessResult, wrongFlash, canvasSize, stickers]);

  const getCanvasXY = useCallback((e) => {
    const canvas = canvasRef.current;
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    return {
      x: (clientX - rect.left) * scaleX,
      y: (clientY - rect.top) * scaleY,
    };
  }, []);

  const handleCanvasClick = useCallback((e) => {
    const { x, y } = getCanvasXY(e);
    if (isHider && gameState === "placing" && selectedSticker) {
      onStickerPlace(x, y);
    } else if (isGuesser && gameState === "guessing") {
      onGuess(x, y);
    }
  }, [isHider, isGuesser, gameState, selectedSticker, getCanvasXY, onStickerPlace, onGuess]);

  const handleMouseMove = useCallback((e) => {
    if (!isHider || gameState !== "placing") return;
    setHoverPos(getCanvasXY(e));
  }, [isHider, gameState, getCanvasXY]);

  const handleFileChange = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => onImageUpload(ev.target.result);
    reader.readAsDataURL(file);
  };

  useEffect(() => {
    if (guessResult === "wrong") {
      setWrongFlash(true);
      setTimeout(() => setWrongFlash(false), 800);
    }
  }, [guessResult]);

  const roleLabel = role === "therapist" ? "מטפל/ת" : "ילד/ה";
  const turnLabel = turnRole === "therapist" ? "המטפל/ת" : "הילד/ה";

  return (
    <div className="game-root" dir="rtl">
      {/* Header */}
      <div className="game-header">
        <div className="game-title">🔍 מחבואים דיגיטליים</div>
        <div className="game-meta">
          <span className={`role-badge role-${role}`}>{roleLabel}</span>
          <span className="round-badge">סיבוב {roundCount + 1}</span>
          <span className={`conn-dot ${connected ? "online" : "offline"}`}>
            {connected ? "✓ מחובר" : "✗ לא מחובר"}
          </span>
        </div>
      </div>

      {/* Instruction banner */}
      <div className={`instruction-bar ${guessResult === "correct" ? "success" : guessResult === "wrong" ? "error" : ""}`}>
        {getInstruction(role, turnRole, gameState, guessResult)}
      </div>

      {/* Canvas area */}
      <div className="canvas-wrapper">
        <canvas
          ref={canvasRef}
          width={canvasSize.w}
          height={canvasSize.h}
          className={`game-canvas ${isGuesser && gameState === "guessing" ? "cursor-crosshair" : isHider && gameState === "placing" && selectedSticker ? "cursor-pointer" : ""}`}
          onClick={handleCanvasClick}
          onMouseMove={handleMouseMove}
          onTouchStart={handleCanvasClick}
        />
      </div>

      {/* Controls */}
      <div className="controls">
        {/* Hider - waiting for image */}
        {isHider && gameState === "waiting" && (
          <div className="control-group">
            <button className="btn btn-upload" onClick={() => fileInputRef.current.click()}>
              📷 העלה/י תמונה
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              style={{ display: "none" }}
              onChange={handleFileChange}
            />
          </div>
        )}

        {/* Hider - placing sticker */}
        {isHider && (gameState === "placing" || gameState === "ready") && (
          <div className="control-group">
            <div className="sticker-label">בחר/י מדבקה להסתיר:</div>
            <div className="sticker-row">
              {stickers.map((s) => (
                <button
                  key={s.id}
                  className={`sticker-btn ${selectedSticker === s.id ? "selected" : ""}`}
                  onClick={() => { setSelectedSticker(s.id); if (gameState === "ready") { /* allow reselect */ } }}
                  title={s.label}
                >
                  {s.emoji}
                </button>
              ))}
            </div>
            {gameState === "placing" && !selectedSticker && (
              <p className="hint-text">← בחר/י מדבקה ואז לחץ/י על התמונה</p>
            )}
            {gameState === "placing" && selectedSticker && (
              <p className="hint-text">לחץ/י על התמונה למקם את המדבקה</p>
            )}
            {gameState === "ready" && (
              <button className="btn btn-reveal" onClick={onReveal}>
                ✅ מוכן/ה! שלח/י לניחוש
              </button>
            )}
          </div>
        )}

        {/* Hider - waiting for guess */}
        {isHider && gameState === "waiting_guess" && (
          <div className="control-group">
            <p className="waiting-text">⏳ מחכה לניחוש...</p>
          </div>
        )}

        {/* Guesser - guessing */}
        {isGuesser && gameState === "guessing" && (
          <div className="control-group">
            <p className="guess-text">👆 לחץ/י על המקום שבו הוסתרה המדבקה!</p>
          </div>
        )}

        {/* Result */}
        {gameState === "result" && (
          <div className="control-group result-group">
            {guessResult === "correct" ? (
              <div className="result-card correct">
                <div className="result-emoji">🎉</div>
                <div className="result-text">כל הכבוד! מצאת את המדבקה!</div>
              </div>
            ) : (
              <div className="result-card wrong">
                <div className="result-emoji">😅</div>
                <div className="result-text">לא בדיוק... הנה איפה היא הייתה!</div>
              </div>
            )}
            <button className="btn btn-next" onClick={onNextRound}>
              🔄 סיבוב הבא — {turnRole === "therapist" ? "הילד/ה" : "המטפל/ת"} מסתיר/ה
            </button>
          </div>
        )}

        {/* Guesser waiting */}
        {isGuesser && (gameState === "waiting" || gameState === "placing" || gameState === "ready" || gameState === "waiting_guess") && !baseImage && (
          <div className="control-group">
            <p className="waiting-text">⏳ מחכה ל{turnLabel} שיעלה/תעלה תמונה...</p>
          </div>
        )}
        {isGuesser && (gameState === "waiting" || gameState === "placing" || gameState === "ready") && baseImage && (
          <div className="control-group">
            <p className="waiting-text">⏳ {turnLabel} מסתיר/ה מדבקה...</p>
          </div>
        )}
      </div>

      {/* Share bar for therapist */}
      {role === "therapist" && (
        <div className="share-bar">
          <span>קישור לילד/ה:</span>
          <span className="share-url-small">{shareUrl}</span>
          <button
            className="btn btn-copy-small"
            onClick={() => navigator.clipboard.writeText(shareUrl)}
          >
            📋 העתק
          </button>
        </div>
      )}
    </div>
  );
}

function getInstruction(role, turnRole, gameState, guessResult) {
  const isHider = role === turnRole;
  if (guessResult === "correct") return "🎉 יופי! מצאת את המדבקה!";
  if (guessResult === "wrong") return "😅 לא בדיוק — בוא/י נראה איפה היא הייתה!";
  if (isHider) {
    if (gameState === "waiting") return "📷 העלה/י תמונה מהמחשב שלך";
    if (gameState === "placing") return "🎯 בחר/י מדבקה ומקם/י אותה על התמונה";
    if (gameState === "ready") return "✅ לחץ/י על 'מוכן/ה' כשסיימת";
    if (gameState === "waiting_guess") return "⏳ מחכה לניחוש של הצד השני...";
  } else {
    if (gameState === "waiting" || gameState === "placing" || gameState === "ready") return "⏳ הצד השני מכין הפתעה בשבילך...";
    if (gameState === "guessing") return "🔍 מצא/י את המדבקה החדשה ולחץ/י עליה!";
    if (gameState === "waiting_guess") return "🔍 מצא/י את המדבקה החדשה ולחץ/י עליה!";
  }
  return "🎮 משחק מחבואים דיגיטליים";
}
