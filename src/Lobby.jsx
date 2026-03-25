export default function Lobby({ roomId, setRoomId, onStartTherapist, onJoinChild, errorMsg }) {
  const isJoining = !!roomId;

  return (
    <div className="lobby">
      <div className="lobby-card">
        <div className="lobby-logo">🔍</div>
        <h1 className="lobby-title">מחבואים דיגיטליים</h1>
        <p className="lobby-subtitle">משחק מצא את ההבדל לזוגות</p>

        {errorMsg && <div className="error-banner">{errorMsg}</div>}

        {isJoining ? (
          <div className="join-section">
            <p className="join-text">הצטרפות לחדר <strong>{roomId}</strong></p>
            <button className="btn btn-child btn-big" onClick={onJoinChild}>
              🎮 הצטרף/י למשחק!
            </button>
            <button
              className="btn btn-ghost"
              onClick={() => {
                setRoomId("");
                window.history.replaceState({}, "", window.location.pathname);
              }}
            >
              ← חזרה
            </button>
          </div>
        ) : (
          <div className="start-section">
            <button className="btn btn-therapist btn-big" onClick={onStartTherapist}>
              🧑‍⚕️ אני המטפל/ת — צור/י חדר חדש
            </button>
            <div className="or-divider">או</div>
            <div className="manual-join">
              <input
                className="room-input"
                placeholder="הכנס/י קוד חדר..."
                value={roomId}
                onChange={(e) => setRoomId(e.target.value.toUpperCase())}
                maxLength={6}
                onKeyDown={(e) => e.key === "Enter" && roomId && onJoinChild()}
              />
              <button
                className="btn btn-child"
                onClick={onJoinChild}
                disabled={!roomId}
              >
                הצטרף/י
              </button>
            </div>
          </div>
        )}

        <div className="lobby-footer">
          <span>🔒 ללא הרשמה · חיבור ישיר · חינמי לגמרי</span>
        </div>
      </div>
    </div>
  );
}
