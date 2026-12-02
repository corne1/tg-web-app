import { clientBookingDeepLink } from "../config.js";
import {
  canCancelBooking,
  canRescheduleBooking,
} from "./bookingRules.js";
import { bookingServiceTitles } from "../db/bookings.js";
import type { BookingRow, MasterProfileRow } from "../db/types.js";
import {
  formatDateLabel,
  formatTime,
  zonedParts,
} from "../services/time.js";

const DAY_LONG = [
  "Воскресенье",
  "Понедельник",
  "Вторник",
  "Среда",
  "Четверг",
  "Пятница",
  "Суббота",
];
const MONTH_LONG = [
  "января",
  "февраля",
  "марта",
  "апреля",
  "мая",
  "июня",
  "июля",
  "августа",
  "сентября",
  "октября",
  "ноября",
  "декабря",
];

function ruHoursLabel(hours: number): string {
  const n = Math.max(0, Math.round(hours));
  const mod10 = n % 10;
  const mod100 = n % 100;
  let word = "часов";
  if (mod10 === 1 && mod100 !== 11) word = "час";
  else if (mod10 >= 2 && mod10 <= 4 && (mod100 < 10 || mod100 >= 20))
    word = "часа";
  return `${n} ${word}`;
}

export function serializeClientBooking(
  booking: BookingRow,
  profile: MasterProfileRow | null,
) {
  const tz = profile?.timezone ?? "Europe/Moscow";
  const cancelHours = profile?.cancel_hours ?? 24;
  const rescheduleHours = profile?.reschedule_hours ?? cancelHours;
  const cancelEnabled = profile?.client_cancel_enabled ?? true;
  const rescheduleEnabled = profile?.client_reschedule_enabled ?? true;
  const active = booking.status !== "cancelled";
  const cancelCheck = active
    ? canCancelBooking({
        startsAt: booking.starts_at,
        cancelHours,
        actorIsClient: true,
        enabled: cancelEnabled,
      })
    : { ok: false as const, reason: "cancelled" };
  const rescheduleCheck = active
    ? canRescheduleBooking({
        startsAt: booking.starts_at,
        cancelHours: rescheduleHours,
        enabled: rescheduleEnabled,
      })
    : { ok: false as const, reason: "cancelled" };

  const cancelBlockedReason =
    cancelCheck.ok === false
      ? cancelCheck.reason === "cancelled"
        ? "Запись уже отменена"
        : cancelCheck.reason === "Client cancel disabled"
          ? "Самостоятельная отмена отключена мастером. Свяжитесь с мастером."
          : `Самостоятельная отмена недоступна менее чем за ${ruHoursLabel(cancelHours)} до визита. Свяжитесь с мастером.`
      : null;
  const rescheduleBlockedReason =
    rescheduleCheck.ok === false
      ? rescheduleCheck.reason === "cancelled"
        ? "Запись уже отменена"
        : rescheduleCheck.reason === "Client reschedule disabled"
          ? "Самостоятельный перенос отключён мастером. Свяжитесь с мастером."
          : `Самостоятельный перенос недоступен менее чем за ${ruHoursLabel(rescheduleHours)} до визита. Свяжитесь с мастером.`
      : null;

  const accessToken = booking.access_token;
  const titles = bookingServiceTitles(booking);
  const priceLabel = booking.price_from
    ? `от ${booking.price.toLocaleString("ru-RU")} ₽`
    : `${booking.price.toLocaleString("ru-RU")} ₽`;
  const parts = zonedParts(new Date(booking.starts_at), tz);
  const today = zonedParts(new Date(), tz);
  const tomorrow = zonedParts(new Date(Date.now() + 86400000), tz);
  const isToday =
    parts.year === today.year &&
    parts.month === today.month &&
    parts.day === today.day;
  const isTomorrow =
    parts.year === tomorrow.year &&
    parts.month === tomorrow.month &&
    parts.day === tomorrow.day;
  const dateShort = `${parts.day} ${MONTH_LONG[parts.month - 1]}`;
  const relativeDay = isToday ? "today" : isTomorrow ? "tomorrow" : "later";

  return {
    id: booking.id,
    startsAt: booking.starts_at,
    date: formatDateLabel(booking.starts_at, tz),
    dateShort,
    weekday: DAY_LONG[parts.weekday] ?? "",
    relativeDay,
    time: formatTime(booking.starts_at, tz),
    masterId: booking.master_id,
    masterName: profile?.name ?? "Мастер",
    masterAvatarUrl: profile?.avatar_url ?? null,
    masterServiceTypeCode: profile?.service_type_code ?? null,
    duration: booking.duration_min,
    price: booking.price,
    priceLabel,
    status: booking.status,
    cancelHours,
    serviceTitles: titles,
    services: booking.services.map((s) => ({
      id: s.id,
      title: s.title,
      durationMin: s.duration_min,
      price: s.price,
      priceMode: s.price_mode,
      priceLabel:
        s.price_mode === "from"
          ? `от ${s.price.toLocaleString("ru-RU")} ₽`
          : `${s.price.toLocaleString("ru-RU")} ₽`,
    })),
    clientName: booking.client_name,
    placeChoice: booking.place_choice,
    placeAddress: booking.place_address,
    comment: booking.client_comment,
    canCancel: cancelCheck.ok,
    canReschedule: rescheduleCheck.ok,
    cancelBlockedReason,
    rescheduleBlockedReason,
    accessToken,
    bookingLink: accessToken ? clientBookingDeepLink(accessToken) : null,
  };
}
