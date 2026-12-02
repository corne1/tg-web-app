import { useCallback, useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import calendarIcon from "../assets/cabinet/calendar.svg";
import { fetchMyBookings } from "../api";
import { BookingsListSkeleton } from "../components/calendar/Skeleton";
import { ClientFlowShell } from "../components/client/ClientFlowShell";
import { ServiceSparkIcon } from "../components/master/ServiceSparkIcon";
import { useBackButton } from "../hooks/useBackButton";
import { useMainButton } from "../hooks/useMainButton";
import { useServiceTypes } from "../hooks/useServiceTypes";
import { formatDuration } from "../lib/clientBookingDraft";
import { resolvePublicMasterAvatarSrc } from "../lib/masterAvatar";
import { monthTitle } from "../lib/scheduleUi";
import type { ClientBooking } from "../types";
import { ChevronRightIcon, cx } from "../ui";

type TabId = "upcoming" | "history";

function upcomingBadge(b: ClientBooking): string {
  const day =
    b.relativeDay === "today"
      ? `Сегодня ${b.dateShort ?? ""}`
      : b.relativeDay === "tomorrow"
        ? `Завтра ${b.dateShort ?? ""}`
        : (b.dateShort ?? b.date);
  return `Предстоит · ${day}`.replace(/\s+/g, " ").trim();
}

function historyBadge(b: ClientBooking): { label: string; tone: "ok" | "bad" } {
  if (b.status === "cancelled") return { label: "Отменён", tone: "bad" };
  return { label: "Завершён", tone: "ok" };
}

function historyMonthKey(b: ClientBooking): string {
  const d = new Date(b.startsAt);
  if (Number.isNaN(d.getTime())) return b.date;
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

function historyMonthTitle(b: ClientBooking): string {
  const d = new Date(b.startsAt);
  if (Number.isNaN(d.getTime())) return b.date;
  return monthTitle(d);
}

export function MyBookingsScreen() {
  const navigate = useNavigate();
  const location = useLocation();
  const { serviceTypes, metaFor } = useServiceTypes();
  const [upcoming, setUpcoming] = useState<ClientBooking[]>([]);
  const [history, setHistory] = useState<ClientBooking[]>([]);
  const [tab, setTab] = useState<TabId>("upcoming");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchMyBookings();
      setUpcoming(data.upcoming);
      setHistory(data.history);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Ошибка загрузки");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    const focusId = (location.state as { focusId?: string } | null)?.focusId;
    if (focusId) {
      navigate(`/client/bookings/${encodeURIComponent(focusId)}`, {
        replace: true,
      });
    }
  }, [location.state, navigate]);

  const goHome = useCallback(() => navigate("/"), [navigate]);
  const openBooking = useCallback(
    (id: string) => navigate(`/client/bookings/${encodeURIComponent(id)}`),
    [navigate],
  );

  useBackButton(goHome);
  useMainButton({ text: "", visible: false, onClick: () => undefined });

  const historyGroups = useMemo(() => {
    const map = new Map<string, { title: string; items: ClientBooking[] }>();
    for (const b of history) {
      const key = historyMonthKey(b);
      const existing = map.get(key);
      if (existing) {
        existing.items.push(b);
        continue;
      }
      map.set(key, { title: historyMonthTitle(b), items: [b] });
    }
    return [...map.values()];
  }, [history]);

  const roleFor = useCallback(
    (b: ClientBooking) =>
      metaFor(b.masterServiceTypeCode, serviceTypes)?.label || "Мастер",
    [metaFor, serviceTypes],
  );

  return (
    <ClientFlowShell title="Мои записи" onBack={goHome}>
      <div className="ms-mb">
        <div className="ms-mb-tabs" role="tablist" aria-label="Разделы записей">
          <button
            type="button"
            role="tab"
            aria-selected={tab === "upcoming"}
            className={cx("ms-mb-tab", tab === "upcoming" && "is-on")}
            onClick={() => setTab("upcoming")}
          >
            <span>Предстоящие</span>
            {upcoming.length > 0 ? (
              <span className="ms-mb-tab-badge">{upcoming.length}</span>
            ) : null}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "history"}
            className={cx("ms-mb-tab", tab === "history" && "is-on")}
            onClick={() => setTab("history")}
          >
            История
          </button>
        </div>

        {error ? <p className="ms-client-error">{error}</p> : null}

        {loading ? (
          <BookingsListSkeleton />
        ) : tab === "upcoming" ? (
          upcoming.length === 0 ? (
            <div className="ms-mb-empty">
              <span className="ms-mb-empty-ico" aria-hidden>
                <img src={calendarIcon} width={28} height={28} alt="" />
              </span>
              <p className="ms-mb-empty-title">У вас пока нет записей</p>
              <p className="ms-mb-empty-sub">
                Когда вы запишетесь к мастеру, информация о визите появится
                здесь.
              </p>
              <button
                type="button"
                className={cx("ms-btn", "ms-btn-primary", "ms-mb-empty-cta")}
                onClick={goHome}
              >
                Записаться
              </button>
            </div>
          ) : (
            <ul className="ms-mb-list">
              {upcoming.map((b) => (
                <li key={b.id} className="ms-mb-card">
                  <span className="ms-mb-badge is-soon">{upcomingBadge(b)}</span>
                  <div className="ms-mb-when">
                    <p className="ms-mb-when-title">
                      {b.dateShort ?? b.date}, {b.time}
                    </p>
                    <p className="ms-mb-when-sub">
                      {[b.weekday, b.duration ? formatDuration(b.duration) : null]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                  </div>

                  <button
                    type="button"
                    className="ms-mb-master"
                    onClick={() =>
                      navigate(`/client/${encodeURIComponent(String(b.masterId))}`)
                    }
                  >
                    <img
                      className="ms-mb-master-avatar"
                      src={resolvePublicMasterAvatarSrc(b.masterAvatarUrl)}
                      alt=""
                      width={40}
                      height={40}
                    />
                    <span className="ms-mb-master-copy">
                      <span className="ms-mb-master-name">{b.masterName}</span>
                      <span className="ms-mb-master-role">{roleFor(b)}</span>
                    </span>
                    <span className="ms-mb-master-chevron" aria-hidden>
                      <ChevronRightIcon />
                    </span>
                  </button>

                  {(b.services && b.services.length > 0) ||
                  (b.serviceTitles && b.serviceTitles.length > 0) ? (
                    <div className="ms-mb-services">
                      <p className="ms-mb-services-label">Услуги и стоимость</p>
                      <ul className="ms-mb-svc-list">
                        {b.services && b.services.length > 0
                          ? b.services.map((svc) => (
                              <li key={svc.id} className="ms-mb-svc">
                                <span className="ms-service-avatar" aria-hidden>
                                  <ServiceSparkIcon className="ms-service-spark" />
                                </span>
                                <span className="ms-mb-svc-copy">
                                  <span className="ms-mb-svc-title">
                                    {svc.title}
                                  </span>
                                  <span className="ms-mb-svc-meta">
                                    {formatDuration(svc.durationMin)}
                                  </span>
                                </span>
                                <span className="ms-mb-svc-price">
                                  {svc.priceLabel}
                                </span>
                              </li>
                            ))
                          : b.serviceTitles!.map((title) => (
                              <li key={title} className="ms-mb-svc">
                                <span className="ms-service-avatar" aria-hidden>
                                  <ServiceSparkIcon className="ms-service-spark" />
                                </span>
                                <span className="ms-mb-svc-copy">
                                  <span className="ms-mb-svc-title">{title}</span>
                                </span>
                              </li>
                            ))}
                      </ul>
                      {b.priceLabel ? (
                        <div className="ms-mb-total">
                          <span>Итого</span>
                          <span>{b.priceLabel}</span>
                        </div>
                      ) : null}
                    </div>
                  ) : null}

                  <button
                    type="button"
                    className="ms-mb-details"
                    onClick={() => openBooking(b.id)}
                  >
                    Подробнее о записи
                  </button>
                </li>
              ))}
            </ul>
          )
        ) : history.length === 0 ? (
          <div className="ms-mb-empty">
            <span className="ms-mb-empty-ico" aria-hidden>
              <img src={calendarIcon} width={28} height={28} alt="" />
            </span>
            <p className="ms-mb-empty-title">История пока пуста</p>
            <p className="ms-mb-empty-sub">
              Здесь появятся завершённые и отменённые записи.
            </p>
          </div>
        ) : (
          <div className="ms-mb-history">
            {historyGroups.map((group) => (
              <section key={group.title} className="ms-mb-history-group">
                <h3 className="ms-mb-history-month">{group.title}</h3>
                <ul className="ms-mb-history-list">
                  {group.items.map((b) => {
                    const badge = historyBadge(b);
                    return (
                      <li key={b.id}>
                        <button
                          type="button"
                          className="ms-mb-history-card"
                          onClick={() => openBooking(b.id)}
                        >
                          <span
                            className={cx(
                              "ms-mb-badge",
                              badge.tone === "ok" ? "is-ok" : "is-bad",
                            )}
                          >
                            {badge.label}
                          </span>
                          <p className="ms-mb-history-when">
                            <img
                              className="ms-mb-history-cal"
                              src={calendarIcon}
                              width={16}
                              height={16}
                              alt=""
                              aria-hidden
                            />
                            {b.dateShort ?? b.date} · {b.time}
                          </p>
                          <div className="ms-mb-history-row">
                            <p className="ms-mb-history-svc">
                              {(b.serviceTitles ?? []).join(" · ") ||
                                b.masterName}
                            </p>
                            {b.priceLabel ? (
                              <p className="ms-mb-history-price">
                                {b.priceLabel}
                              </p>
                            ) : null}
                          </div>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </section>
            ))}
          </div>
        )}
      </div>
    </ClientFlowShell>
  );
}
