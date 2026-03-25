import { useState, useEffect, useRef, useCallback } from "react";
import Peer from "peerjs";
import GameCanvas from "./GameCanvas";
import Lobby from "./Lobby";
import "./App.css";

const STICKERS = [
  { id: "sunglasses", emoji: "😎", label: "משקפי שמש" },
  { id: "ball", emoji: "⚽", label: "כדור" },
  { id: "hat", emoji: "🎩", label: "כובע" },
  { id: "alien", emoji: "👽", label: "חייזר" },
  { id: "star", emoji: "⭐", label: "כוכב" },
  { id: "heart", emoji: "❤️", label: "לב" },
  { id: "rainbow", emoji: "🌈", label: "קשת" },
  { id: "pizza", emoji: "🍕", label: "פיצה" },
];

function generateRoomId() {
  return Math.random().toString(36).substring(2, 8).toUpperCase();
}

export default function App() {
  const [phase, setPhase] = useState("lobby"); // lobby | connecting | game
  const [role, setRole] = useState(null); // therapist | child
  const [roomId, setRoomId] = useState("");
  const [peer, setPeer] = useState(null);
  const [conn, setConn] = useState(null);
  const [connected, setConnected] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  // Game state
  const [gameState, setGameState] = useState("waiting"); // waiting | placing | reveal | guessing | result
  const [baseImage, setBaseImage] = useState(null); // dataURL
  const [placedStickers, setPlacedStickers] = useState([]); // [{id, emoji, x, y}]
  const [newSticker, setNewSticker] = useState(null); // the one just added this round
  const [selectedSticker, setSelectedSticker] = useState(null);
  const [guessResult, setGuessResult] = useState(null); // null | 'correct' | 'wrong'
  const [turnRole, setTurnRole] = useState("therapist"); // who is hiding this round
  const [roundCount, setRoundCount] = useState(0);
  const [confetti, setConfetti] = useState(false);

  const connRef = useRef(null);

  // Parse URL for room ID
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const rid = params.get("room");
    if (rid) {
      setRoomId(rid.toUpperCase());
      setRole("child");
    }
  }, []);

  const sendMsg = useCallback(
    (data) => {
      if (connRef.current && connRef.current.open) {
        connRef.current.send(data);
      }
    },
    []
  );

  const handleMessage = useCallback((data) => {
    if (data.type === "image") {
      setBaseImage(data.image);
      setPlacedStickers(data.stickers || []);
      setNewSticker(null);
      setGameState("waiting");
    } else if (data.type === "reveal") {
      setNewSticker(data.sticker);
      setPlacedStickers(data.stickers);
      setGameState("guessing");
      setGuessResult(null);
    } else if (data.type === "guess_result") {
      setGuessResult(data.correct ? "correct" : "wrong");
      if (data.correct) setConfetti(true);
      setGameState("result");
    } else if (data.type === "next_round") {
      setTurnRole(data.nextHider);
      setRoundCount((r) => r + 1);
      setGameState("waiting");
      setGuessResult(null);
      setNewSticker(null);
      setSelectedSticker(null);
      if (data.clearImage) {
        setBaseImage(null);
        setPlacedStickers([]);
      }
    }
  }, []);

  // Create peer as therapist
  const startAsTherapist = () => {
    const rid = generateRoomId();
    setRoomId(rid);
    setRole("therapist");
    setTurnRole("therapist");
    const newPeer = new Peer(`hidenseek-${rid}`, {
      host: "0.peerjs.com",
      port: 443,
      path: "/",
      secure: true,
    });
    newPeer.on("open", () => {
      setPhase("connecting");
      setPeer(newPeer);
      const url = `${window.location.origin}${window.location.pathname}?room=${rid}`;
      window.history.replaceState({}, "", `?room=${rid}`);
      newPeer.on("connection", (connection) => {
        connRef.current = connection;
        setConn(connection);
        connection.on("open", () => {
          setConnected(true);
          setPhase("game");
          setGameState("waiting");
        });
        connection.on("data", handleMessage);
        connection.on("close", () => setConnected(false));
      });
    });
    newPeer.on("error", (e) => setErrorMsg("שגיאת חיבור: " + e.type));
  };

  // Join as child
  const joinAsChild = () => {
    if (!roomId) return;
    setRole("child");
    setTurnRole("therapist");
    const newPeer = new Peer(undefined, {
      host: "0.peerjs.com",
      port: 443,
      path: "/",
      secure: true,
    });
    newPeer.on("open", (id) => {
      setPhase("connecting");
      setPeer(newPeer);
      const connection = newPeer.connect(`hidenseek-${roomId.toUpperCase()}`);
      connRef.current = connection;
      setConn(connection);
      connection.on("open", () => {
        setConnected(true);
        setPhase("game");
        setGameState("waiting");
      });
      connection.on("data", handleMessage);
      connection.on("close", () => setConnected(false));
    });
    newPeer.on("error", (e) => setErrorMsg("שגיאת חיבור: " + e.type));
  };

  // Therapist uploads image
  const handleImageUpload = (dataURL) => {
    setBaseImage(dataURL);
    setPlacedStickers([]);
    setNewSticker(null);
    setGameState("placing");
    sendMsg({ type: "image", image: dataURL, stickers: [] });
  };

  // Therapist places sticker
  const handleStickerPlace = (x, y) => {
    if (!selectedSticker || gameState !== "placing") return;
    const sticker = STICKERS.find((s) => s.id === selectedSticker);
    const placed = { ...sticker, x, y, key: Date.now() };
    setNewSticker(placed);
    const updated = [...placedStickers, placed];
    setPlacedStickers(updated);
    setGameState("ready");
  };

  // Therapist reveals
  const handleReveal = () => {
    if (!newSticker) return;
    sendMsg({ type: "reveal", sticker: newSticker, stickers: placedStickers });
    setGameState("waiting_guess");
  };

  // Child guesses
  const handleGuess = (x, y) => {
    if (gameState !== "guessing") return;
    const hit =
      newSticker &&
      Math.abs(x - newSticker.x) < 60 &&
      Math.abs(y - newSticker.y) < 60;
    setGuessResult(hit ? "correct" : "wrong");
    if (hit) setConfetti(true);
    setGameState("result");
    sendMsg({ type: "guess_result", correct: hit });
  };

  // Next round
  const handleNextRound = () => {
    const nextHider = turnRole === "therapist" ? "child" : "therapist";
    setTurnRole(nextHider);
    setRoundCount((r) => r + 1);
    setGameState("waiting");
    setGuessResult(null);
    setNewSticker(null);
    setSelectedSticker(null);
    setConfetti(false);
    const clearImage = nextHider !== role;
    if (clearImage || nextHider !== turnRole) {
      setBaseImage(null);
      setPlacedStickers([]);
    }
    sendMsg({ type: "next_round", nextHider, clearImage: true });
  };

  const shareUrl = `${window.location.origin}${window.location.pathname}?room=${roomId}`;

  const isHider = role === turnRole;
  const isGuesser = role !== turnRole;

  return (
    <div className="app-root" dir="rtl">
      {confetti && <Confetti onDone={() => setConfetti(false)} />}
      {phase === "lobby" && (
        <Lobby
          roomId={roomId}
          setRoomId={setRoomId}
          onStartTherapist={startAsTherapist}
          onJoinChild={joinAsChild}
          errorMsg={errorMsg}
        />
      )}
      {phase === "connecting" && (
        <div className="connecting-screen">
          <div className="connecting-card">
            <div className="spinner" />
            <h2>מתחברים...</h2>
            {role === "therapist" && (
              <>
                <p>שלח/י את הקישור הזה לילד/ה:</p>
                <div className="share-url">{shareUrl}</div>
                <button
                  className="btn btn-copy"
                  onClick={() => navigator.clipboard.writeText(shareUrl)}
                >
                  📋 העתק קישור
                </button>
              </>
            )}
            {role === "child" && <p>מחכה למטפל/ת...</p>}
          </div>
        </div>
      )}
      {phase === "game" && (
        <GameCanvas
          role={role}
          turnRole={turnRole}
          isHider={isHider}
          isGuesser={isGuesser}
          gameState={gameState}
          baseImage={baseImage}
          placedStickers={placedStickers}
          newSticker={newSticker}
          selectedSticker={selectedSticker}
          setSelectedSticker={setSelectedSticker}
          guessResult={guessResult}
          stickers={STICKERS}
          onImageUpload={handleImageUpload}
          onStickerPlace={handleStickerPlace}
          onReveal={handleReveal}
          onGuess={handleGuess}
          onNextRound={handleNextRound}
          roundCount={roundCount}
          connected={connected}
          roomId={roomId}
          shareUrl={shareUrl}
        />
      )}
    </div>
  );
}

function Confetti({ onDone }) {
  const colors = ["#FF6B6B", "#FFE66D", "#4ECDC4", "#A8E6CF", "#FF8B94", "#B8B8FF"];
  const pieces = Array.from({ length: 60 }, (_, i) => ({
    id: i,
    color: colors[i % colors.length],
    left: Math.random() * 100,
    delay: Math.random() * 0.8,
    size: 8 + Math.random() * 8,
    rotate: Math.random() * 360,
  }));

  useEffect(() => {
    const t = setTimeout(onDone, 3000);
    return () => clearTimeout(t);
  }, [onDone]);

  return (
    <div className="confetti-overlay">
      {pieces.map((p) => (
        <div
          key={p.id}
          className="confetti-piece"
          style={{
            left: `${p.left}%`,
            background: p.color,
            width: p.size,
            height: p.size,
            animationDelay: `${p.delay}s`,
            transform: `rotate(${p.rotate}deg)`,
          }}
        />
      ))}
    </div>
  );
}
