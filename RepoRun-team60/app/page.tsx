"use client";
import type { TimelineEvent } from "../lib/timeline";
import { useState as use, useEffect, useRef } from "react";
import { form, link } from "../lib/form";
import QRCode from "qrcode";
import { sections } from "../lib/sections";
const date = (s: string) =>
  new Date(s.slice(0, 10) + "T12:00").toLocaleDateString("mk-MK", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
const when = (s: string) => date(s) + " · " + s.slice(11);
async function api(op: string, args: any = {}, file?: File) {
  const data = JSON.stringify({ ...args, op }),
    fd = new FormData();
  fd.set("data", data);
  if (file) fd.set(op === "decision" ? "referral" : "photo", file);
  try {
    const r = await fetch("/api", {
      method: "POST",
      headers: { "x-demo": "1" },
      body: file ? fd : data,
    });
    if (r.status === 401) location.reload();
    const v = await r.json();
    if (!r.ok) {
      if (op === "login") return v;
      alert(v.error);
      return null;
    }
    return v;
  } catch {
    alert("Проверете ја врската.");
    return null;
  }
}
function Brand() {
  return (
    <a href="/" className="brand" aria-label="Мој преглед — почетна страница">
      <b className="logo" aria-hidden="true">
        ✚
      </b>
      Мој преглед
    </a>
  );
}
export default function Page() {
  const [me, set] = use<any>(),
    [busy, B] = use(false),
    [error, E] = use("");
  const init = () => api("init").then(set);
  useEffect(() => {
    void init();
  }, []);
  const user = me?.doctor || me?.patient;
  return (
    <main>
      <header>
        <Brand />
        {user ? (
          <button
            className="light"
            onClick={async () => {
              if (await api("logout")) location.assign("/");
            }}
          >
            Одјава
          </button>
        ) : (
          <span className="badge">ДЕМО</span>
        )}
      </header>
      {!me ? (
        <p>Се вчитува…</p>
      ) : me.guest ? (
        <div className="welcome">
          <div>
            <small>ПОДГОТОВКА ЗА ПРЕГЛЕД</small>
            <h1>
              Вашиот преглед
              <br />
              почнува <em>тука.</em>
            </h1>
            <p>
              Внесете шифра на лекар и изберете термин. Опишете што ве мачи за
              лекарот да може да се подготви за разговорот.
            </p>
            <div className="art" aria-hidden>
              <svg viewBox="0 0 400 128">
                <path
                  d="M0 80H86L102 57 120 102 143 15 166 80H400"
                  stroke="#158275"
                  fill="none"
                  strokeWidth="4"
                  strokeLinejoin="round"
                />
                <g transform="translate(255 6) rotate(8 52 55)">
                  <rect
                    width="108"
                    y="10"
                    height="100"
                    rx="18"
                    fill="#096459"
                  />
                  <rect
                    x="6"
                    y="35"
                    width="96"
                    height="69"
                    rx="12"
                    fill="white"
                  />
                  <path
                    d="M26 4v16m55-16v16"
                    stroke="#163b40"
                    strokeWidth="8"
                    strokeLinecap="round"
                  />
                  <path
                    d="M33 68l14 14 28-30"
                    stroke="#158275"
                    strokeWidth="9"
                    strokeLinecap="round"
                    fill="none"
                  />
                </g>
              </svg>
            </div>
          </div>
          <section>
            <h2>Најава</h2>
            <p>За пациенти и матични лекари</p>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const f = new FormData(e.currentTarget);
                B(true);
                E("");
                const result = await api("login", Object.fromEntries(f));
                if (result === true) await init();
                else E(result?.error || "Обидете се повторно.");
                B(false);
              }}
            >
              <label>
                Е-пошта
                <input
                  name="email"
                  type="email"
                  autoComplete="username"

                  required
                  maxLength={254}
                />
              </label>
              <label>
                Лозинка
                <input
                  name="password"
                  type="password"
                  autoComplete="current-password"
                  required
                  maxLength={128}
                />
              </label>
              <p role="alert" className="red">
                {error}
              </p>
              <button className="w-full" disabled={busy}>
                {busy ? "Се најавувате…" : "Најави се →"}
              </button>
            </form>
          </section>
        </div>
      ) : me.patient ? (
        <Patient {...me} />
      ) : (
        <Doctor d={me.doctor} />
      )}
      <footer>
        Демо со измислени податоци · Не внесувајте вистински лични или
        здравствени податоци.
      </footer>
    </main>
  );
}
function Patient({ patient }: { patient: any }) {
  const [historyOpen, toggleHistory] = use(false),
    [step, S] = use(0),
    [q, Q] = use<any>({
      ...patient,
      code: new URLSearchParams(location.search).get("lekar") || "",
      symptoms: "",
      details: "",
      drugs: "",
      slot: "",
      consent: false,
    }),
    [result, found] = use<{
      code: string;
      doctor: { name: string; city: string; clinic: string } | null;
    }>(),
    [slots, A] = use<string[]>([]),
    [day, D] = use(""),
    [file, F] = use<File>(),
    [err, E] = use(""),
    [busy, B] = use(false);
  const code = q.code;
  useEffect(() => {
    if (!/^\d{3}$/.test(code)) return;
    let alive = true;
    const timer = setTimeout(async () => {
      const response = await api("doctor", { code });
      if (alive && response) found({ code, doctor: response.doctor });
    }, 250);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [code]);
  const d = (result?.code === code ? result?.doctor : undefined)!,
    check = form.safeParse(q);
  const set = (k: string, v: any) => Q({ ...q, [k]: v });
  async function times() {
    const a = await api("slots", { code });
    if (a) {
      A(a);
      D(a[0]?.slice(0, 10) || "");
      set("slot", "");
      S(1);
    }
  }
  const none = "Не пијам лекови";
  return (
    <article>
      <small>{patient.name} · ПАЦИЕНТ</small>
      <div className="patient-tabs">
        <button
          aria-pressed={!historyOpen}
          className={historyOpen ? "light" : ""}
          onClick={() => toggleHistory(false)}
        >
          Закажување
        </button>
        <button
          aria-pressed={historyOpen}
          className={historyOpen ? "" : "light"}
          onClick={() => toggleHistory(true)}
        >
          Историја
        </button>
      </div>
      {historyOpen && <Timeline />}
      <div hidden={historyOpen}>
        <Inbox />
        <nav>
          {["Лекар", "Термин", "Прашалник", "Потврда"].map((s, i) => (
            <span key={s} className={step === i ? "current" : ""}>
              {i + 1}. {s}
            </span>
          ))}
        </nav>
        <section>
          {step === 0 ? (
            <>
              <h2>Изберете лекар</h2>
              <p>
                Внесете ја шифрата или скенирајте го QR-кодот со камерата на
                телефонот.
              </p>
              <label>
                Шифра на лекар
                <input
                  inputMode="numeric"
                  maxLength={3}
                  placeholder="Три цифри"
                  value={q.code}
                  onChange={(e) => set("code", e.target.value)}
                />
              </label>
              <div aria-live="polite">
                {d ? (
                  <div className="notice">
                    <b>✓ {d.name}</b> · {d.clinic}, {d.city}
                  </div>
                ) : d === null ? (
                  <p className="red">Нема лекар со оваа шифра.</p>
                ) : code && !/^\d{3}$/.test(code) ? (
                  <p>Внесете три цифри.</p>
                ) : code ? (
                  <p>Се проверува шифрата…</p>
                ) : null}
              </div>

              <button className="mt-5 w-full" disabled={!d} onClick={times}>
                Изберете термин →
              </button>
            </>
          ) : step === 1 ? (
            <>
              <h2>Слободни термини</h2>
              <p>{d.name} · 10 минути · локално време во Скопје</p>
              {day ? (
                <>
                  <label>
                    Датум
                    <select
                      value={day}
                      onChange={(e) => {
                        D(e.target.value);
                        set("slot", "");
                      }}
                    >
                      {[...new Set(slots.map((s) => s.slice(0, 10)))].map(
                        (s) => (
                          <option key={s} value={s}>
                            {date(s)}
                          </option>
                        ),
                      )}
                    </select>
                  </label>
                  <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                    {slots
                      .filter((s) => s.startsWith(day))
                      .map((s) => (
                        <button
                          className={s === q.slot ? "" : "light"}
                          key={s}
                          onClick={() => set("slot", s)}
                        >
                          {s.slice(11)}
                        </button>
                      ))}
                  </div>
                </>
              ) : (
                <p>Нема слободни термини во следните 30 дена.</p>
              )}
              <button
                className="mt-5 w-full"
                disabled={!q.slot}
                onClick={() => S(2)}
              >
                Кон прашалникот →
              </button>
            </>
          ) : step === 2 ? (
            <>
              <h2>Подготовка за преглед</h2>
              <p>
                {d.name} · {when(q.slot)}
              </p>
              <div className="pair">
                {["Име", "Презиме", "Матичен број", "Шифра на лекар"].map(
                  (s, i) => (
                    <label key={s}>
                      {s}
                      <input
                        readOnly
                        value={[...q.name.split(" "), q.pin, q.code][i]}
                      />
                    </label>
                  ),
                )}
              </div>
              {Object.entries({
                symptoms: "Кои симптоми ги имате и од кога?",
                drugs: "Кои лекови ги пиете?",
                details: "Опишете го проблемот подетално",
              }).map(([k, s]) => (
                <div key={k}>
                  <label>
                    {s}
                    <textarea
                      disabled={k === "drugs" && q.drugs === none}
                      rows={k === "details" ? 4 : 2}
                      value={q[k]}
                      onChange={(e) => set(k, e.target.value)}
                    />
                    <span className="red">
                      {
                        check.error?.issues.find((i) => i.path[0] === k)
                          ?.message
                      }
                    </span>
                  </label>
                  {k === "drugs" && (
                    <label>
                      <input
                        type="checkbox"
                        checked={q.drugs === none}
                        onChange={(e) => set(k, e.target.checked ? none : "")}
                      />
                      {none}
                    </label>
                  )}
                </div>
              ))}
              <label>
                Слика по избор · JPG или PNG до 5 МБ
                <input
                  type="file"
                  accept="image/jpeg,image/png"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    F(f);
                    E(
                      f &&
                        (f.size > 5242880 ||
                          !["image/jpeg", "image/png"].includes(f.type))
                        ? "Проверете ги форматот и големината."
                        : "",
                    );
                  }}
                />
                {file?.name}
                <span className="red">{err}</span>
              </label>
              <label>
                <input
                  type="checkbox"
                  checked={q.consent}
                  onChange={(e) => set("consent", e.target.checked)}
                />
                Се согласувам избраниот лекар да ја види мојата историја додека
                прегледот е активен и одговорите и историјата да се обработат со
                AI преку Везилка. Сликата и упатите остануваат во апликацијата.
              </label>
              <button
                className="w-full"
                disabled={!check.success || !!err || busy}
                onClick={async () => {
                  B(true);
                  if (await api("book", q, file)) {
                    S(3);
                    F(undefined);
                  }
                  B(false);
                }}
              >
                Потврди
              </button>
            </>
          ) : (
            <>
              <h2>✓ Закажан преглед</h2>
              <p>
                {d.name} · {d.clinic}, {d.city}
              </p>
              <h3>{when(q.slot)}</h3>
              <div className="red mt-5">
                При итни симптоми повикајте 194, не чекајте го терминот.
              </div>
              <button
                type="button"
                className="mt-5 w-full"
                onClick={() => location.replace("/")}
              >
                ← Назад на почетната страница
              </button>
            </>
          )}
          {step > 0 && step < 3 && (
            <button
              className="light mt-3"
              disabled={busy}
              onClick={() => S(step - 1)}
            >
              ← Назад
            </button>
          )}
        </section>
      </div>
    </article>
  );
}
function Doctor({ d }: { d: any }) {
  const [tab, T] = use(0),
    [filters, P] = use({ date: "", name: "", pin: "", only: false }),
    [rows, R] = use<any[]>([]),
    [a, A] = use<any>(),
    [undo, U] = use(0),
    [notice, notify] = use(""),
    [qr, Q] = use(""),
    [hours, H] = use(d.hours),
    [version, V] = use(0),
    [saved, S] = use(false);
  useEffect(() => {
    QRCode.toDataURL(link(location.origin, d.code), { width: 600 }).then(Q);
  }, [d.code]);
  useEffect(() => {
    if (tab > 1 || a) return;
    let alive = true;
    const timer = setTimeout(async () => {
      const res = await api("list", { ...filters, archive: tab === 1 });
      if (alive && res) R(res);
    }, 180);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [filters, tab, version, a]);
  useEffect(() => {
    if (a?.report?.status !== "Обработка" || a.archived) return;
    let active = true;
    const t = setTimeout(async () => {
      const next = await api("detail", { id: a.id });
      if (active && next) A(next);
    }, 3000);
    return () => {
      active = false;
      clearTimeout(t);
    };
  }, [a]);
  useEffect(() => {
    if (a || tab !== 0 || !rows.some((r) => r.status === "Обработка")) return;
    const t = setTimeout(() => V((v) => v + 1), 4000);
    return () => clearTimeout(t);
  }, [a, rows, tab]);
  async function decide(id: number, data: any, file?: File) {
    if (await api("decision", { id, ...data }, file)) {
      U(["complete", "finish"].includes(data.kind) ? id : 0);
      notify(
        data.kind === "finish"
          ? "Прегледот е архивиран без порака."
          : data.kind === "cancel"
            ? "Терминот е ослободен. Пораката е испратена."
            : data.kind === "complete"
              ? "Прегледот е архивиран. Пораката е испратена."
              : "Прегледот е повторно активен.",
      );
      A(null);
      R(rows.filter((r) => r.id !== id));
      V(version + 1);
    }
  }
  const open = async (id: number) => {
    const v = await api("detail", { id });
    if (v) {
      A(v);
      notify("");
      U(0);
    }
  };
  const time = (m: number) =>
    String(Math.floor(m / 60)).padStart(2, "0") +
    ":" +
    String(m % 60).padStart(2, "0");
  return (
    <>
      <small>
        {d.name} · {d.clinic} · {d.code}
      </small>
      <nav>
        {["Термини", "Архива", "Распоред", "QR код"].map((s, i) => (
          <button
            key={s}
            className={tab === i ? "" : "light"}
            onClick={() => {
              A(null);
              T(i);
              R([]);
            }}
          >
            {s}
          </button>
        ))}
      </nav>
      {notice && (
        <div className="notice">
          {notice}{" "}
          {!!undo && (
            <button onClick={() => decide(undo, { kind: "restore" })}>
              Врати
            </button>
          )}
        </div>
      )}
      {a ? (
        <article>
          <button className="light" onClick={() => A(null)}>
            ← Назад
          </button>
          <section>
            <small>{when(a.slot)}</small>
            <h2>{a.patient.name}</h2>
            <p>
              {a.patient.pin} · {d.code}
            </p>
            {a.urgent && <b className="red">Итно</b>}
            <h3>Извештај · {a.report.status}</h3>
            {a.report.body &&
              JSON.parse(a.report.body)
                .slice(0, 8)
                .map((s: string, i: number) => (
                  <div key={i}>
                    <b>{sections[i]}</b>
                    <p className="whitespace-pre-wrap">{s}</p>
                  </div>
                ))}
            <Summary
              key={"summary-" + a.id}
              visit={a}
              update={(next: any) =>
                A((old: any) => (old?.id === next.id ? next : old))
              }
            />
            <h3>Оригинални одговори</h3>
            <p>Симптоми · {a.form.symptoms}</p>
            <p>Лекови · {a.form.drugs}</p>
            <p>Опис · {a.form.details}</p>
            {a.photo && <img src={a.photo} alt="Слика од пациентот" />}
            {a.history && (
              <>
                <h3>Мој термин</h3>
                {!a.history.length && <p>Нема претходни податоци.</p>}
                {a.history.map((h: any, i: number) => (
                  <div key={i} className="notice">
                    {h.status && (
                      <>
                        <b>{h.status}</b> · {h.doctor}
                        <br />
                        Термин · {when(h.slot)}
                        <br />
                      </>
                    )}
                    {h.date} · {h.symptoms}
                    <br />
                    Дијагноза · {h.diagnosis}
                    <br />
                    {h.note ? (
                      <>
                        <p className="whitespace-pre-wrap">{h.note}</p>
                        {h.specialist && (
                          <strong>Упат до · {h.specialist}</strong>
                        )}
                      </>
                    ) : (
                      <>
                        Терапија · {h.therapy}
                        <br />
                        Алергии · {h.allergies}
                        <br />
                        Наоди · {h.labs}
                      </>
                    )}
                  </div>
                ))}
              </>
            )}
            {a.archived ? (
              <>
                {a.outcome && (
                  <div className="notice">
                    <b>Испратено образложение</b>
                    <p>{a.outcome.note}</p>
                    {a.outcome.diagnosis && (
                      <p>Дијагноза · {a.outcome.diagnosis}</p>
                    )}
                  </div>
                )}
                <button onClick={() => decide(a.id, { kind: "restore" })}>
                  Врати
                </button>
              </>
            ) : (
              <Decision
                key={"decision-" + a.id}
                visit={a}
                save={(data, file) => decide(a.id, data, file)}
              />
            )}
          </section>
        </article>
      ) : tab < 2 ? (
        <section>
          <h2>
            {tab ? "Архивирани прегледи" : "Активни прегледи"} · {rows.length}
          </h2>
          <div className="grid sm:grid-cols-4 gap-3">
            {(["date", "name", "pin"] as const).map((k, i) => (
              <label key={k}>
                {["Датум", "Име", "Матичен број"][i]}
                <input
                  type={i ? "text" : "date"}
                  maxLength={i === 2 ? 13 : 80}
                  value={filters[k]}
                  onChange={(e) =>
                    P({
                      ...filters,
                      [k]:
                        i === 2
                          ? e.target.value.replace(/\D/g, "")
                          : e.target.value,
                    })
                  }
                />
              </label>
            ))}
            <label className="self-center">
              <input
                type="checkbox"
                checked={filters.only}
                onChange={(e) => P({ ...filters, only: e.target.checked })}
              />
              Само итни
            </label>
          </div>
          {rows.map((r) => (
            <button className="row" key={r.id} onClick={() => open(r.id)}>
              <b>{when(r.slot)}</b>
              <span>
                {r.name}
                <br />
                {r.pin}
              </span>
              <span className="font-normal">
                {r.summary} · {r.status}
              </span>
              <span className={r.urgent ? "red" : "badge"}>
                {r.urgent ? "Итно" : "Редовно"} →
              </span>
            </button>
          ))}
          {!rows.length && <p>Нема термини за овој избор.</p>}
          <button className="light mt-3" onClick={() => V(version + 1)}>
            Освежи
          </button>
        </section>
      ) : tab === 2 ? (
        <article>
          <section>
            <h2>Работно време</h2>
            <p>
              Ист распоред за избраните денови. Постојните резервации
              остануваат.
            </p>
            {["Пон", "Вто", "Сре", "Чет", "Пет", "Саб", "Нед"].map((s, i) => {
              const day = String((i + 1) % 7);
              return (
                <label className="inline-block mr-5" key={s}>
                  <input
                    type="checkbox"
                    checked={hours.days.includes(day)}
                    onChange={(e) => {
                      S(false);
                      H({
                        ...hours,
                        days: e.target.checked
                          ? hours.days + day
                          : hours.days.replace(day, ""),
                      });
                    }}
                  />
                  {s}
                </label>
              );
            })}
            <div className="pair">
              {["start", "end"].map((k, i) => (
                <label key={k}>
                  {i ? "До" : "Од"}
                  <select
                    value={hours[k]}
                    onChange={(e) => {
                      S(false);
                      H({ ...hours, [k]: Number(e.target.value) });
                    }}
                  >
                    {Array.from({ length: 144 }, (_, j) => (
                      <option key={j} value={(j + i) * 10}>
                        {time((j + i) * 10)}
                      </option>
                    ))}
                  </select>
                </label>
              ))}
            </div>
            <button
              disabled={!hours.days || hours.start >= hours.end}
              onClick={async () => S(!!(await api("hours", hours)))}
            >
              Зачувај
            </button>
            {saved && " ✓ Зачувано"}
          </section>
        </article>
      ) : (
        <article>
          <section className="text-center">
            <h2>{d.name}</h2>
            <p>
              {d.clinic} · {d.city} · Шифра {d.code}
            </p>
            <h3>Скенирајте за да закажете преглед</h3>
            {qr && (
              <img
                className="mx-auto w-80"
                src={qr}
                alt="QR код за закажување"
              />
            )}
            <a download={d.code + ".png"} href={qr}>
              Преземи
            </a>{" "}
            <button onClick={() => window.print()}>Печати</button>
          </section>
        </article>
      )}
    </>
  );
}

function Inbox() {
  const [messages, set] = use<any[]>([]),
    [expanded, show] = use(false);
  useEffect(() => {
    let active = true;
    async function load() {
      if (document.hidden) return;
      try {
        const r = await fetch("/api", {
          method: "POST",
          headers: { "x-demo": "1" },
          body: JSON.stringify({ op: "messages" }),
        });
        if (r.status === 401) {
          location.reload();
          return;
        }
        if (r.ok) {
          const m = await r.json();
          if (active) set(m);
        }
      } catch {}
    }
    void load();
    const timer = setInterval(load, 12000);
    document.addEventListener("visibilitychange", load);
    return () => {
      active = false;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", load);
    };
  }, []);
  const unread = messages.filter((m) => !m.seen);
  return (
    <div className="my-4">
      <button
        className={unread.length ? "w-full" : "light w-full"}
        aria-expanded={expanded}
        onClick={() => show(!expanded)}
      >
        Пораки од лекар · {messages.length} {expanded ? "↑" : "↓"}
      </button>
      <div role="status">
        {!expanded && unread.length > 0 && (
          <div className="notice">
            Нови пораки · {unread.length} —{" "}
            {unread[0].kind === "cancel"
              ? "Откажан термин"
              : unread[0].kind === "complete"
                ? "Завршен преглед"
                : "Повторно активен преглед"}{" "}
            · {when(unread[0].slot)}
          </div>
        )}
      </div>
      {expanded && (
        <section className="mt-3">
          <h2>Пораки од лекар</h2>
          {!messages.length && <p>Сè уште немате пораки.</p>}
          {messages.map((m) => (
            <div key={m.id} className="py-4 border-t">
              <small>
                {!m.seen ? "НОВО · " : ""}
                {when(m.issued)}
              </small>
              <h3 className="mt-2">
                {m.kind === "cancel"
                  ? "Откажан термин"
                  : m.kind === "complete"
                    ? "Завршен преглед"
                    : "Повторно активен преглед"}
              </h3>
              <p>
                {m.doctor}
                <br />
                Термин · {when(m.slot)}
              </p>
              {m.note && <p className="whitespace-pre-wrap">{m.note}</p>}
              {m.diagnosis && (
                <p>
                  <b>Дијагноза</b> · {m.diagnosis}
                </p>
              )}
              {(m.hasPdf || m.specialist) && (
                <>
                  {m.specialist && (
                    <p>
                      <b>Упат до</b> · {m.specialist}
                    </p>
                  )}
                  <button onClick={() => download(m.id)}>
                    Преземи упат (PDF)
                  </button>
                </>
              )}
              {!m.seen && (
                <button
                  className="light mt-2 block"
                  onClick={async () => {
                    if (await api("seen", { id: m.id }))
                      set((old) =>
                        old.map((x) =>
                          x.id === m.id ? { ...x, seen: true } : x,
                        ),
                      );
                  }}
                >
                  Означи како прочитано
                </button>
              )}
            </div>
          ))}
        </section>
      )}
    </div>
  );
}
function Decision({
  visit,
  save,
}: {
  visit: any;
  save: (data: any, file?: File) => Promise<void>;
}) {
  const [note, N] = use(""),
    [file, F] = use<File>(),
    [diagnosis, D] = use(""),
    [busy, B] = use(false);
  const cancel = visit.canCancel;
  const invalid =
    !!file &&
    (!file.name.toLowerCase().endsWith(".pdf") ||
      !file.size ||
      file.size > 5242880);
  return (
    <div className="mt-6 border-t">
      <h3>{cancel ? "Опции за терминот" : "Завршување на прегледот"}</h3>
      <p>
        {cancel
          ? "Ако го откажете терминот, пациентот ќе добие порака и терминот ќе се ослободи."
          : "По испраќањето пациентот ќе го добие образложението, а прегледот ќе се архивира."}
      </p>
      <label>
        Образложение за пациентот {cancel ? "(по избор)" : "(за испраќање)"}
        <textarea
          value={note}
          onChange={(e) => N(e.target.value)}
          maxLength={2000}
          rows={4}
        />
      </label>
      {cancel ? (
        <label>
          Прикачи упат · PDF до 5 МБ
          <input
            type="file"
            accept=".pdf,application/pdf"
            onChange={(e) => F(e.target.files?.[0])}
          />
          {invalid && (
            <span role="alert" className="red">
              Изберете PDF до 5 МБ.
            </span>
          )}
          <span className="block mt-2 text-sm font-normal">
            Може да испратите само упат, само образложение или двете.
          </span>
        </label>
      ) : (
        <label>
          Дијагноза (по избор)
          <input
            value={diagnosis}
            maxLength={300}
            onChange={(e) => D(e.target.value)}
          />
        </label>
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        <button
          className={cancel ? "bg-red-800" : ""}
          disabled={busy || invalid || (!note.trim() && !(cancel && file))}
          onClick={async () => {
            if (
              !confirm(
                cancel
                  ? "Да се откаже терминот и да се испрати пораката до пациентот?"
                  : "Да се заврши прегледот и да се испрати образложението?",
              )
            )
              return;
            B(true);
            try {
              await save(
                {
                  kind: cancel ? "cancel" : "complete",
                  note,
                  diagnosis,
                },
                file,
              );
            } finally {
              B(false);
            }
          }}
        >
          {cancel ? "Откажи термин и испрати" : "Заврши преглед и испрати"}
        </button>
        <button
          type="button"
          className={cancel ? "" : "light"}
          disabled={busy}
          onClick={async () => {
            if (
              (file || note.trim() || diagnosis.trim()) &&
              !confirm(
                "Внесените податоци нема да се испратат. Да се архивира прегледот без порака?",
              )
            )
              return;
            B(true);
            try {
              await save({ kind: "finish" });
            } finally {
              B(false);
            }
          }}
        >
          Заврши преглед
        </button>
      </div>
      <p className="mt-3 text-sm">
        „Заврши преглед“ го преместува терминот во архивата без да испрати
        порака до пациентот.
      </p>
    </div>
  );
}

function Summary({
  visit,
  update,
}: {
  visit: any;
  update: (next: any) => void;
}) {
  const [pending, setPending] = use(false);
  const [animating, setAnimating] = use(false);
  useEffect(() => {
    if (!animating) return;
    const timer = window.setTimeout(() => setAnimating(false), 2000);
    return () => window.clearTimeout(timer);
  }, [animating]);
  const { report, id, archived } = visit;
  const text = report.body && JSON.parse(report.body)[8];
  const processing = report.status === "Обработка";
  const stalled =
    processing && Date.now() - Date.parse(report.updated) > 100000;
  const busy = pending || (processing && !stalled && !archived);
  const panel = useRef<HTMLDivElement>(null);
  const requested = useRef(false);
  useEffect(() => {
    if (!requested.current || busy || !text) return;
    requested.current = false;
    if (!text || report.status === "Грешка") return;
    const timer = window.setTimeout(
      () =>
        panel.current?.scrollIntoView({
          block: "start",
          behavior: window.matchMedia("(prefers-reduced-motion: reduce)")
            .matches
            ? "auto"
            : "smooth",
        }),
      120,
    );
    return () => window.clearTimeout(timer);
  }, [busy, text, report.status]);
  async function start() {
    requested.current = true;
    setAnimating(true);
    setPending(true);
    try {
      const [ok] = await Promise.all([
        api("retry", { id }),
        new Promise((resolve) => setTimeout(resolve, 2000)),
      ]);
      if (ok) {
        const next = await api("detail", { id });
        if (next) update(next);
      }
    } finally {
      setPending(false);
    }
  }
  return (
    <div ref={panel} className="notice my-5 scroll-mt-5">
      <h3 className="mt-0">AI сумаризација на пациентот</h3>
      <div role="status" aria-live="polite">
        {busy ? (
          <div key="loading">
            <p className="mb-2">
              Се анализираат пријавениот проблем и претходните лекувања…
            </p>
            {animating && (
              <div className="summary-track" aria-hidden="true">
                <div />
              </div>
            )}
          </div>
        ) : report.status === "Грешка" || stalled ? (
          <p>Обработката не успеа. Оригиналните одговори се достапни подолу.</p>
        ) : text ? (
          <>
            <small>Везилка · За проверка од лекар</small>
            <p
              data-summary-answer
              className="whitespace-pre-wrap text-slate-900 mt-3 mb-0"
            >
              {text}
            </p>
          </>
        ) : archived ? (
          <p>Овој извештај нема AI сумаризација.</p>
        ) : null}
      </div>
      {!busy &&
        !archived &&
        (!text || stalled || report.status === "Грешка") && (
          <button onClick={start}>
            {report.status === "Демо" || report.status === "AI"
              ? "Направи AI сумаризација"
              : "Повтори обработка"}
          </button>
        )}
    </div>
  );
}

async function download(id: number) {
  try {
    const r = await fetch("/api", {
      method: "POST",
      headers: { "x-demo": "1" },
      body: JSON.stringify({ op: "pdf", id }),
    });
    if (!r.ok) throw Error();
    const a = document.createElement("a");
    a.href = URL.createObjectURL(await r.blob());
    a.download = "upat-" + id + ".pdf";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 30000);
  } catch {
    alert("Упатот не може да се преземе. Обидете се повторно.");
  }
}
const sources = {
  health: "Мое здравје",
  form: "Мои внесови",
  doctor: "Од лекар",
};
function Timeline() {
  const [data, set] = use<TimelineEvent[] | null>(),
    [filter, choose] = use("all"),
    [rev, refresh] = use(0);
  useEffect(() => {
    let active = true;
    set(undefined);
    api("timeline").then((rows) => {
      if (active) set(rows);
    });
    return () => {
      active = false;
    };
  }, [rev]);
  const rows = data?.filter((row) => filter === "all" || row.source === filter);
  return (
    <section className="timeline">
      <div className="flex items-center justify-between gap-2">
        <h2 className="mb-0">Моја историја</h2>
        <button
          className="light"
          disabled={data === undefined}
          onClick={() => refresh((v) => v + 1)}
        >
          Освежи
        </button>
      </div>
      <p className="mt-2">
        Прегледи, прашалници и пораки, почнувајќи од најновите.
      </p>
      <label>
        Извор на податоци
        <select value={filter} onChange={(e) => choose(e.target.value)}>
          <option value="all">Сите записи</option>
          {Object.entries(sources).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
      </label>
      <div role="status">
        {data === undefined
          ? "Се вчитува историјата…"
          : data === null
            ? "Историјата не се вчита. Притиснете „Освежи“."
            : !rows?.length
              ? "Нема записи за овој избор."
              : ""}
      </div>
      <ol>
        {rows?.map((r, i) => (
          <li key={r.key} className={"event " + r.source}>
            {r.at.slice(0, 4) !== rows[i - 1]?.at.slice(0, 4) && (
              <h3>{r.at.slice(0, 4)}</h3>
            )}
            <TimelineCard event={r} />
          </li>
        ))}
      </ol>
    </section>
  );
}
function TimelineCard({ event: r }: { event: TimelineEvent }) {
  const [photo, setPhoto] = use("");
  return (
    <div className="event-card">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <time dateTime={r.at}>
          {r.at.includes("T") ? when(r.at) : date(r.at)}
        </time>
        <span>{sources[r.source]}</span>
      </div>
      <h4>{r.title}</h4>
      <dl>
        {Object.entries(r.fields)
          .filter(([, value]) => value)
          .map(([label, value]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{label === "Термин" ? when(value) : value}</dd>
            </div>
          ))}
      </dl>
      {r.pdf && (
        <button className="mt-3" onClick={() => download(r.pdf!)}>
          Преземи упат (PDF)
        </button>
      )}
      {r.photo && (
        <button
          className="light mt-3"
          onClick={async () =>
            setPhoto(photo ? "" : (await api("myPhoto", { id: r.photo })) || "")
          }
        >
          {photo ? "Скриј ја сликата" : "Прикажи ја сликата"}
        </button>
      )}
      {photo && (
        <img
          className="mt-3 rounded-lg"
          src={photo}
          alt="Моја слика од прашалникот"
        />
      )}
    </div>
  );
}
