import type { WallPerson } from '../../../api.ts';
import { dutch, nlTime } from '../../day-language.ts';
import { eventFaces } from '../../people/match.ts';
import { longDay } from '../month.ts';
import { weekStore } from './state.ts';
import { weekDayCard, type WallCalendarWeek, type WeekModel } from './week.ts';
import './light-week.css';

type Props = {
  model: WeekModel;
  data: WallCalendarWeek | null;
  people: readonly WallPerson[];
  person: string | null;
  now: number;
  onDay: (day: string) => void;
  onEvent: (id: string, day: string) => void;
};

export function LightWeek({ model, data, people, person, now, onDay, onEvent }: Props) {
  const days = model.days.map(head => {
    const card = weekDayCard(head.day, model, data, now, person, people);
    const rows = card.rows.map(row => {
      const event = model.events.get(row.id);
      const faces = eventFaces(row.title, people, row.work ? model.workPerson : null);
      const ids = faces.kind === 'people' ? faces.ids : [];
      const names = people.filter(p => ids.includes(p.id)).map(p => p.name);
      const index = people.findIndex(p => ids.includes(p.id));
      return {
        ...row, day: head.day, color: index < 0 ? 'family' : index % 5,
        label: names.join(' · ') || (row.work ? model.work : dutch ? 'Gezin' : 'Family'),
        start: event?.start && !event.all_day ? Date.parse(event.start) : NaN,
      };
    });
    return { head, card, rows };
  });
  const upcoming = days.flatMap(d => d.rows)
    .filter(row => row.start > now && model.events.get(row.id)?.days[0] === row.day)
    .sort((a, b) => a.start - b.start);
  const first = upcoming[0];
  const simultaneous = first ? upcoming.filter(row => row.start === first.start).length - 1 : 0;
  const empty = days.every(d => !d.rows.length);
  const status = model.corner.lines.join(' ');
  const family = dutch ? 'Iedereen' : 'Everyone';
  return (
    <div className="light-week">
      {first && !model.cover ? (
        <button type="button" className="lw-banner" onClick={() => onEvent(first.id, first.day)}>
          <div><small>{dutch ? 'Eerstvolgende' : 'Next up'}</small><b>{first.time}</b></div>
          <div><b>{first.title}</b><span>{longDay(first.day)} · {first.label}
            {simultaneous > 0 && (dutch ? ` · +${simultaneous} tegelijk` : ` · +${simultaneous} at the same time`)}</span></div>
        </button>
      ) : (
        <div className="lw-banner">
          <div><small>{model.title}</small><b>{model.cover?.title ?? (model.unread ? status : empty
            ? (dutch ? 'Geen afspraken' : 'No events')
            : (dutch ? 'Geen volgende starttijd' : 'No upcoming timed events'))}</b></div>
        </div>
      )}
      <nav aria-label={family}>
        <button aria-pressed={!person} onClick={() => weekStore.set({ person: null })}>{family}</button>
        {people.map((p, index) => (
          <button key={p.id} aria-pressed={person === p.id} onClick={() => weekStore.set({ person: person === p.id ? null : p.id })}>
            <i data-tone={index % 5}>{Array.from(p.name)[0]?.toUpperCase()}</i><span>{p.name}</span>
          </button>
        ))}
        <strong>{dutch ? nlTime(now) : new Date(now).toLocaleTimeString('en-US', { timeZone: data?.tz, hour: 'numeric', minute: '2-digit' })}</strong>
      </nav>
      <div className="lw-days">
        {days.map(({ head, card, rows }) => (
          <div className="lw-day" key={head.day} data-current={head.today}>
            <button className="lw-heading" aria-label={card.title} onClick={() => onDay(head.day)}>
              {head.today ? (dutch ? 'Vandaag' : 'Today') : card.title.split(' ')[0]}<b>{head.date}</b>
            </button>
            {rows.slice(0, 3).map(row => (
              <button key={row.id} className="lw-event" data-tone={row.color} onClick={() => onEvent(row.id, head.day)}>
                <b>{row.time}</b><span>{row.title}</span><small>{row.label}</small>
              </button>
            ))}
            {rows.length > 3 && <button className="lw-more" onClick={() => onDay(head.day)}>+{rows.length - 3} {dutch ? 'meer' : 'more'}</button>}
            {!rows.length && <p>{card.sub}</p>}
          </div>
        ))}
      </div>
      <footer role="status">{status}</footer>
    </div>
  );
}
