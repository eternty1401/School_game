import { useEffect, useRef, useState } from "react";
import { BookOpen, KeyRound, RotateCcw, Volume2, VolumeX } from "lucide-react";
import { ROOM_INFO, type Question } from "@/game/questions";
import { Mansion } from "@/game/mansion";
import { setVoice, sfxCorrect, sfxKey, sfxStep, sfxWin, sfxWrong, speak, unlockAudio } from "@/game/audio";

type Phase = "intro" | "play" | "puzzle" | "key" | "escape" | "fail" | "reset";

type Puzzle = {
  room: number;
  boss: boolean;
  questions: Question[];
  index: number;
  answered: boolean;
  correctCount: number;
  picked: number | null;
  fib: string;
  bad: boolean;
};

function fa(n: number) {
  return String(Math.max(0, Math.floor(n))).replace(/\d/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[Number(d)] ?? d);
}

function norm(str: string) {
  return str
    .trim()
    .replace(/ي/g, "ی")
    .replace(/ك/g, "ک")
    .replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)))
    .replace(/\s+/g, "")
    .toLowerCase();
}

function answerOf(q: Question) {
  if (q.type === "mcq") return q.options[q.correct] ?? "";
  if (q.type === "tf") return q.correct ? "درست" : "نادرست";
  return q.answers[0] ?? "";
}

const goldBtn =
  "rounded-xl bg-gold px-4 py-3 text-base font-bold text-bg transition hover:brightness-110 disabled:opacity-50";
const bloodBtn =
  "rounded-xl bg-blood px-4 py-3 text-base font-bold text-fg transition hover:brightness-110";
const ghostBtn =
  "rounded-xl border border-line bg-bg px-4 py-3 text-base font-semibold text-muted";

export function MansionGame() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engRef = useRef<Mansion | null>(null);
  const voiceRef = useRef(true);
  const revRef = useRef(-1);
  const bannerTimer = useRef(0);
  const [phase, setPhase] = useState<Phase>("intro");
  const [hudTick, setHudTick] = useState(0);
  const [voice, setVoiceOn] = useState(true);
  const [continued, setContinued] = useState(false);
  const [banner, setBanner] = useState<{ title: string; sub: string } | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [puzzle, setPuzzle] = useState<Puzzle | null>(null);
  const [keyRoom, setKeyRoom] = useState(1);
  const [fail, setFail] = useState({ correct: 0, total: 15 });
  const [burst, setBurst] = useState(0);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const stickRef = useRef<HTMLDivElement>(null);
  const dragging = useRef(false);
  const phaseRef = useRef<Phase>("intro");
  const backRef = useRef<Phase>("intro");
  const doneRef = useRef(false);
  phaseRef.current = phase;

  const eng = engRef.current;
  const hud = eng?.hud;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const game = new Mansion();
    engRef.current = game;
    if (game.hud.hasProgress) setContinued(true);

    game.onEnter = (title, sub) => {
      setBanner({ title, sub });
      window.clearTimeout(bannerTimer.current);
      bannerTimer.current = window.setTimeout(() => setBanner(null), 2600);
      speak(`${title}. ${sub}`);
    };
    game.onToast = (message) => {
      setToast(message);
      window.setTimeout(() => setToast(null), 2400);
      speak(message);
    };
    game.onStep = () => sfxStep();
    game.onPuzzle = (room, questions) => {
      doneRef.current = false;
      setPuzzle({
        room,
        boss: false,
        questions,
        index: 0,
        answered: false,
        correctCount: 0,
        picked: null,
        fib: "",
        bad: false,
      });
      setPhase("puzzle");
    };
    game.onBoss = (questions) => {
      doneRef.current = false;
      setPuzzle({
        room: 0,
        boss: true,
        questions,
        index: 0,
        answered: false,
        correctCount: 0,
        picked: null,
        fib: "",
        bad: false,
      });
      setPhase("puzzle");
      speak("نبرد نهایی. پانزده معما. اگر بیشتر را درست حل کنی، آزاد می‌شوی.");
    };
    game.onEscape = () => setPhase("escape");

    let dead = false;
    let raf = 0;
    let last = performance.now();

    const fit = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const w = Math.max(1, Math.floor(rect.width));
      const h = Math.max(1, Math.floor(rect.height));
      const bw = Math.floor(w * dpr);
      const bh = Math.floor(h * dpr);
      if (canvas.width !== bw || canvas.height !== bh) {
        canvas.width = bw;
        canvas.height = bh;
      }
      game.resize(w, h, dpr);
    };

    const loop = (now: number) => {
      if (dead) return;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      fit();
      game.frame(dt);
      const ctx = canvas.getContext("2d");
      if (ctx) game.draw(ctx);
      if (game.hud.rev !== revRef.current) {
        revRef.current = game.hud.rev;
        setHudTick(game.hud.rev);
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);

    const down = (e: KeyboardEvent) => {
      const typing = e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement;
      if (typing) return;
      if (phaseRef.current !== "play") return;
      if (!game.playing || game.paused) return;
      if (
        e.code === "ArrowUp" ||
        e.code === "ArrowDown" ||
        e.code === "ArrowLeft" ||
        e.code === "ArrowRight" ||
        e.code === "Space"
      ) {
        e.preventDefault();
      }
      game.keysDown.add(e.code);
      if (!e.repeat && (e.code === "KeyE" || e.code === "Space" || e.code === "Enter")) game.interact();
    };
    const up = (e: KeyboardEvent) => game.keysDown.delete(e.code);
    const blur = () => game.keysDown.clear();
    const pointer = (e: PointerEvent) => {
      if (!game.playing || game.paused) return;
      const rect = canvas.getBoundingClientRect();
      game.click(e.clientX - rect.left, e.clientY - rect.top);
    };

    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", blur);
    document.addEventListener("visibilitychange", blur);
    canvas.addEventListener("pointerdown", pointer);

    return () => {
      dead = true;
      cancelAnimationFrame(raf);
      window.clearTimeout(bannerTimer.current);
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", blur);
      document.removeEventListener("visibilitychange", blur);
      canvas.removeEventListener("pointerdown", pointer);
      game.dispose();
      engRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (phase !== "play") engRef.current?.setStick(0, 0);
  }, [phase]);

  useEffect(() => {
    if (phase !== "puzzle" || !puzzle) return;
    const q = puzzle.questions[puzzle.index];
    if (q) speak(q.q);
  }, [phase, puzzle?.index, puzzle?.boss, puzzle?.room]);

  function toggleVoice() {
    const next = !voiceRef.current;
    voiceRef.current = next;
    setVoiceOn(next);
    setVoice(next);
    if (next) speak("صدا روشن شد");
  }

  function begin() {
    unlockAudio();
    engRef.current?.start();
    setPhase("play");
  }

  function endStick(e: React.PointerEvent) {
    dragging.current = false;
    const el = stickRef.current;
    if (el?.hasPointerCapture(e.pointerId)) el.releasePointerCapture(e.pointerId);
    setKnob({ x: 0, y: 0 });
    engRef.current?.setStick(0, 0);
  }

  function moveStick(e: React.PointerEvent) {
    if (!dragging.current) return;
    const el = stickRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const max = r.width / 2 - 16;
    let dx = e.clientX - (r.left + r.width / 2);
    let dy = e.clientY - (r.top + r.height / 2);
    const len = Math.hypot(dx, dy);
    if (len > max) {
      dx = (dx / len) * max;
      dy = (dy / len) * max;
    }
    setKnob({ x: dx, y: dy });
    const nx = dx / max;
    const ny = dy / max;
    engRef.current?.setStick(Math.abs(nx) < 0.14 ? 0 : nx, Math.abs(ny) < 0.14 ? 0 : ny);
  }

  function grade(ok: boolean, picked: number | null = null) {
    const current = puzzle?.questions[puzzle.index];
    if (!puzzle || puzzle.answered || !current) return;
    setPuzzle((prev) => {
      if (!prev || prev.answered) return prev;
      return {
        ...prev,
        answered: true,
        bad: !ok,
        picked: picked ?? prev.picked,
        correctCount: prev.correctCount + (ok ? 1 : 0),
      };
    });
    if (ok) sfxCorrect();
    else {
      sfxWrong();
      engRef.current?.shake(5);
    }
    speak((ok ? "آفرین. " : "اشکالی ندارد. ") + current.exp);
  }

  function nextQuestion() {
    if (!puzzle) return;
    const q = puzzle.questions[puzzle.index];
    if (!q || !puzzle.answered) return;
    if (puzzle.index + 1 >= puzzle.questions.length) {
      if (doneRef.current) return;
      doneRef.current = true;
      const total = puzzle.questions.length;
      const correct = puzzle.correctCount;
      if (puzzle.boss) {
        const win = engRef.current?.finishBoss(correct, total) ?? false;
        setHudTick((n) => n + 1);
        if (win) {
          sfxWin();
          setBurst((b) => b + 1);
          setPhase("escape");
          speak("تبریک. از عمارت نفرین‌شده فرار کردی.");
        } else {
          setFail({ correct, total });
          setPhase("fail");
          speak(`نبرد را نباختی کامل، اما ${fa(correct)} از ${fa(total)} کافی نبود.`);
        }
      } else {
        engRef.current?.grantRoom(puzzle.room, correct, total);
        setKeyRoom(puzzle.room);
        setHudTick((n) => n + 1);
        sfxKey();
        setBurst((b) => b + 1);
        setPhase("key");
        const title = ROOM_INFO[puzzle.room]?.title ?? "اتاق";
        speak(`کلید ${title} را گرفتی.`);
      }
      return;
    }
    setPuzzle({
      ...puzzle,
      index: puzzle.index + 1,
      answered: false,
      picked: null,
      fib: "",
      bad: false,
    });
  }

  const q = puzzle?.questions[puzzle.index];
  const showPlay = phase === "play";

  return (
    <div className="fixed inset-0 overflow-hidden bg-bg text-fg" onContextMenu={(e) => e.preventDefault()}>
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full touch-none" aria-hidden />

      <div className="pointer-events-none absolute inset-x-0 top-0 z-10 flex items-start justify-between gap-2 p-3">
        <div className="pointer-events-auto rounded-2xl border border-line bg-surface/90 px-3 py-2 backdrop-blur-sm">
          <div className="text-sm font-bold text-gold">عمارت نفرین‌شده</div>
          {hud && phase !== "intro" ? (
            <div className="mt-1 flex items-center gap-2 text-xs text-muted">
              <KeyRound className="size-3.5 text-gold" aria-hidden />
              <span>{fa(hud.keys)} از ۱۲</span>
            </div>
          ) : null}
          {hud && phase !== "intro" ? (
            <div className="mt-1 flex max-w-40 flex-wrap gap-1" aria-hidden>
              {Array.from({ length: 12 }, (_, i) => (
                <span key={i} className={i < hud.keys ? "size-2 rounded-full bg-gold" : "size-2 rounded-full bg-line"} />
              ))}
            </div>
          ) : null}
        </div>
        <div className="pointer-events-auto flex gap-2">
          <button type="button" className={ghostBtn + " px-3 py-2"} onClick={toggleVoice} aria-pressed={voice}>
            {voice ? <Volume2 className="size-5" /> : <VolumeX className="size-5" />}
            <span className="sr-only">{voice ? "قطع صدا" : "روشن کردن صدا"}</span>
          </button>
          <button
            type="button"
            className={ghostBtn + " px-3 py-2"}
            onClick={() => {
              backRef.current = phaseRef.current;
              setPhase("reset");
            }}
          >
            <RotateCcw className="size-5" />
            <span className="sr-only">شروع دوباره</span>
          </button>
        </div>
      </div>

      {banner && showPlay ? (
        <div className="pointer-events-none absolute inset-x-0 top-24 z-10 flex justify-center px-4" aria-live="polite">
          <div className="max-w-md rounded-2xl border border-line bg-surface/90 px-4 py-3 text-center backdrop-blur-sm">
            <div className="font-bold text-gold">{banner.title}</div>
            <p className="mt-1 text-sm leading-6 text-muted">{banner.sub}</p>
          </div>
        </div>
      ) : null}

      {toast && showPlay ? (
        <div className="pointer-events-none absolute inset-x-0 bottom-36 z-10 flex justify-center px-4 md:bottom-20">
          <div className="rounded-full border border-line bg-surface/95 px-4 py-2 text-sm text-fg">{toast}</div>
        </div>
      ) : null}

      {showPlay && hud?.near ? (
        <div className="pointer-events-none absolute inset-x-0 bottom-32 z-10 flex justify-center px-4 md:bottom-8">
          <div className="rounded-full border border-gold/60 bg-surface/95 px-4 py-2 text-sm font-bold text-gold">
            {hud.near}
          </div>
        </div>
      ) : null}

      {showPlay ? (
        <p className="pointer-events-none absolute inset-x-0 bottom-3 z-10 hidden text-center text-xs text-muted md:block">
          حرکت WASD یا لمس زمین · تعامل E
        </p>
      ) : null}

      {showPlay ? (
        <div className="absolute inset-x-0 bottom-4 z-10 flex items-end justify-between px-4 md:hidden">
          <div
            ref={stickRef}
            className="relative size-32 touch-none rounded-full border border-line bg-surface/70"
            aria-label="حرکت"
            onPointerDown={(e) => {
              dragging.current = true;
              e.currentTarget.setPointerCapture(e.pointerId);
              moveStick(e);
            }}
            onPointerMove={moveStick}
            onPointerUp={endStick}
            onPointerCancel={endStick}
          >
            <div
              className="absolute top-1/2 left-1/2 size-14 rounded-full bg-gold/90"
              style={{ transform: `translate(calc(-50% + ${knob.x}px), calc(-50% + ${knob.y}px))` }}
            />
          </div>
          <button
            type="button"
            className={
              "flex size-16 items-center justify-center rounded-full font-bold " +
              (hud?.near ? "bg-gold text-bg" : "border border-line bg-surface/80 text-fg")
            }
            onPointerDown={(e) => {
              e.preventDefault();
              engRef.current?.interact();
            }}
          >
            <BookOpen className="size-6" />
            <span className="sr-only">تعامل</span>
          </button>
        </div>
      ) : null}

      {phase === "intro" ? (
        <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 flex justify-center p-3">
          <section className="pointer-events-auto max-h-96 w-full max-w-xl overflow-y-auto rounded-3xl border border-line bg-surface/95 p-5 shadow-2xl">
            <h1 className="text-2xl font-bold text-gold">عمارت نفرین‌شده</h1>
            <div className="mt-3 space-y-3 text-sm leading-7 text-fg">
              <p>چشمانت را باز می‌کنی. تالار تاریک است و فانوس کوچکی در دستت. هیچ راه برگشتی نیست.</p>
              <blockquote className="border-s-4 border-gold ps-3 text-muted">
                دوازده اتاق را یکی‌یکی باز کن. در هر اتاق پنج معماست. کلید هر اتاق را که گرفتی، درِ نهایی با دوازده کلید باز می‌شود. اتاق آخر از همه سخت‌تر است.
              </blockquote>
              <p>با دکمه‌های حرکت یا لمس زمین راه برو. به در نزدیک شو تا وارد شوی. کنار کتاب، دکمهٔ تعامل را بزن.</p>
            </div>
            <button type="button" className={bloodBtn + " mt-4 w-full"} onClick={begin}>
              {continued ? "ادامهٔ راه در عمارت" : "ورود به عمارت"}
            </button>
          </section>
        </div>
      ) : null}

      {phase === "puzzle" && puzzle && q ? (
        <div className="absolute inset-0 z-30 flex items-end justify-center bg-bg/75 p-3 sm:items-center">
          <section className="max-h-full w-full max-w-xl overflow-y-auto rounded-3xl border border-line bg-surface p-5">
            <div className="mb-3 flex items-center justify-between gap-3">
              <h2 className="font-bold text-gold">
                {puzzle.boss ? "اتاق نهایی" : (ROOM_INFO[puzzle.room]?.title ?? "معما")}
              </h2>
              <span className="text-sm text-muted">
                {fa(puzzle.index + 1)} از {fa(puzzle.questions.length)}
              </span>
            </div>
            <div className="mb-3 flex flex-wrap gap-1" aria-hidden>
              {puzzle.questions.map((_, i) => (
                <span
                  key={i}
                  className={
                    i < puzzle.index ? "size-2 rounded-full bg-gold" : i === puzzle.index ? "size-2 rounded-full bg-fg" : "size-2 rounded-full bg-line"
                  }
                />
              ))}
            </div>
            <p className="mb-1 text-xs font-bold text-muted">
              {q.type === "mcq" ? "چهارگزینه‌ای" : q.type === "tf" ? "درست یا نادرست" : "جای خالی"}
            </p>
            <p className="mb-4 text-lg font-bold leading-8">{q.q}</p>
            {q.type === "mcq" ? (
              <div className="flex flex-col gap-2">
                {q.options.map((opt, i) => {
                  const state = !puzzle.answered ? "" : i === q.correct ? "ok" : i === puzzle.picked ? "bad" : "";
                  return (
                    <button
                      key={opt}
                      type="button"
                      disabled={puzzle.answered}
                      className={
                        "rounded-xl border px-4 py-3 text-right font-medium " +
                        (state === "ok"
                          ? "border-gold bg-gold/15 text-fg"
                          : state === "bad"
                            ? "shake border-blood bg-blood/25 text-fg"
                            : "border-line bg-bg text-fg hover:border-gold")
                      }
                      onClick={() => grade(i === q.correct, i)}
                    >
                      {opt}
                    </button>
                  );
                })}
              </div>
            ) : null}
            {q.type === "tf" ? (
              <div className="grid grid-cols-2 gap-2">
                {[
                  { label: "درست", value: true },
                  { label: "نادرست", value: false },
                ].map((opt) => {
                  const picked = puzzle.picked === (opt.value ? 1 : 0);
                  const state = !puzzle.answered ? "" : opt.value === q.correct ? "ok" : picked ? "bad" : "";
                  return (
                    <button
                      key={opt.label}
                      type="button"
                      disabled={puzzle.answered}
                      className={
                        "rounded-xl border px-4 py-3 font-bold " +
                        (state === "ok"
                          ? "border-gold bg-gold/15"
                          : state === "bad"
                            ? "shake border-blood bg-blood/25"
                            : "border-line bg-bg hover:border-gold")
                      }
                      onClick={() => grade(opt.value === q.correct, opt.value ? 1 : 0)}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            ) : null}
            {q.type === "fib" && !puzzle.answered ? (
              <form
                className="flex flex-col gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!puzzle.fib.trim()) return;
                  const ok = q.answers.some((a) => norm(a) === norm(puzzle.fib));
                  grade(ok);
                }}
              >
                <input
                  value={puzzle.fib}
                  onChange={(e) => setPuzzle({ ...puzzle, fib: e.target.value })}
                  className="w-full rounded-xl border border-line bg-bg px-4 py-3 text-center text-fg outline-none focus:border-gold"
                  placeholder="پاسخ را بنویس"
                  autoComplete="off"
                />
                <button type="submit" className={goldBtn} disabled={!puzzle.fib.trim()}>
                  بررسی
                </button>
              </form>
            ) : null}
            {puzzle.answered ? (
              <div className={"mt-4 rounded-xl border px-4 py-3 text-sm leading-7 " + (puzzle.bad ? "border-blood" : "border-gold")}>
                <strong className="block text-fg">{puzzle.bad ? "پاسخ درست" : "آفرین"}</strong>
                {puzzle.bad ? <span className="text-gold">{answerOf(q)}</span> : null}
                <p className="mt-1 text-muted">{q.exp}</p>
                <button type="button" className={goldBtn + " mt-3 w-full"} onClick={nextQuestion}>
                  {puzzle.index + 1 >= puzzle.questions.length
                    ? puzzle.boss
                      ? "پایان نبرد"
                      : "گرفتن کلید"
                    : "معمای بعدی"}
                </button>
              </div>
            ) : null}
          </section>
        </div>
      ) : null}

      {phase === "key" ? (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-bg/70 p-4">
          <section className="w-full max-w-sm rounded-3xl border border-gold bg-surface p-6 text-center">
            <KeyRound className="mx-auto size-16 text-gold" />
            <h2 className="mt-3 text-xl font-bold text-gold">کلید {ROOM_INFO[keyRoom]?.title ?? "اتاق"}</h2>
            <p className="mt-2 text-sm leading-7 text-muted">یک قدم به در نهایی نزدیک‌تر شدی. برگرد تالار و اتاق بعدی را باز کن.</p>
            <button
              type="button"
              className={goldBtn + " mt-4 w-full"}
              onClick={() => {
                engRef.current?.resume();
                setPhase("play");
              }}
            >
              بازگشت به عمارت
            </button>
          </section>
        </div>
      ) : null}

      {phase === "fail" ? (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-bg/75 p-4">
          <section className="w-full max-w-sm rounded-3xl border border-blood bg-surface p-6 text-center">
            <h2 className="text-xl font-bold text-blood">هنوز زندانی‌ای</h2>
            <p className="mt-2 text-sm leading-7 text-muted">
              {fa(fail.correct)} از {fa(fail.total)} درست بود. برای فرار باید دست‌کم به شصت درصد برسی.
            </p>
            <div className="mt-4 flex flex-col gap-2">
              <button
                type="button"
                className={bloodBtn}
                onClick={() => {
                  doneRef.current = false;
                  const questions = engRef.current?.bossSet() ?? [];
                  setPuzzle({
                    room: 0,
                    boss: true,
                    questions,
                    index: 0,
                    answered: false,
                    correctCount: 0,
                    picked: null,
                    fib: "",
                    bad: false,
                  });
                  setPhase("puzzle");
                }}
              >
                تلاش دوباره
              </button>
              <button
                type="button"
                className={ghostBtn}
                onClick={() => {
                  engRef.current?.resume();
                  setPhase("play");
                }}
              >
                برگشت به اتاق
              </button>
            </div>
          </section>
        </div>
      ) : null}

      {phase === "escape" && hud ? (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-bg/75 p-4">
          <section className="w-full max-w-lg rounded-3xl border border-gold bg-surface p-6 text-center">
            <h2 className="text-2xl font-bold text-gold">از عمارت بیرون آمدی</h2>
            <p className="mt-2 text-sm leading-7 text-muted">
              در نهایی باز شد. نور حیاط به داخل می‌ریزد. کلیدها هنوز در جیب توست.
            </p>
            <dl className="mt-4 grid grid-cols-2 gap-2 text-center sm:grid-cols-4">
              {[
                [fa(hud.xp), "امتیاز"],
                [fa(hud.minutes), "دقیقه"],
                [fa(hud.correct), "درست"],
                [fa(hud.wrong), "نادرست"],
              ].map(([val, label]) => (
                <div key={label} className="rounded-xl border border-line bg-bg px-2 py-3">
                  <dt className="text-xs text-muted">{label}</dt>
                  <dd className="text-xl font-bold text-gold">{val}</dd>
                </div>
              ))}
            </dl>
            <button
              type="button"
              className={goldBtn + " mt-4 w-full"}
              onClick={() => {
                engRef.current?.resume();
                setPhase("play");
              }}
            >
              ماندن در عمارت
            </button>
          </section>
        </div>
      ) : null}

      {phase === "reset" ? (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-bg/80 p-4">
          <section className="w-full max-w-sm rounded-3xl border border-line bg-surface p-6 text-center">
            <h2 className="text-lg font-bold text-gold">شروع از نو</h2>
            <p className="mt-2 text-sm leading-7 text-muted">همهٔ کلیدها و امتیاز پاک می‌شود.</p>
            <div className="mt-4 flex gap-2">
              <button type="button" className={ghostBtn + " flex-1"} onClick={() => setPhase(backRef.current)}>
                انصراف
              </button>
              <button
                type="button"
                className={bloodBtn + " flex-1"}
                onClick={() => {
                  engRef.current?.reset();
                  setPuzzle(null);
                  setContinued(false);
                  setBanner(null);
                  setPhase("intro");
                  speak("بازی از نو شروع شد.");
                }}
              >
                پاک کن
              </button>
            </div>
          </section>
        </div>
      ) : null}

      {burst > 0 ? <Confetti id={burst} /> : null}
      <span className="sr-only">{hudTick}</span>
    </div>
  );
}

function Confetti({ id }: { id: number }) {
  const bits = Array.from({ length: 26 }, (_, i) => ({
    i,
    left: (i * 37 + id * 3) % 100,
    delay: (i % 7) * 0.06,
    tone: i % 3,
  }));
  return (
    <>
      {bits.map((b) => (
        <span
          key={`${id}-${b.i}`}
          className={"confetti-bit " + (b.tone === 0 ? "bg-gold" : b.tone === 1 ? "bg-blood" : "bg-fg")}
          style={{ left: `${b.left}%`, animationDelay: `${b.delay}s` }}
        />
      ))}
    </>
  );
}
