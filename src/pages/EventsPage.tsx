import { Link } from 'react-router-dom';
import { getMainLink } from '../data/venues';
import { useOgMeta } from '../hooks/useOgMeta';

const MAIN = getMainLink();

interface RecurringEvent {
  id: string;
  title: string;
  description: string;
  dayLabel: string;
  dayNumbers: number[]; // 0=Sun ... 6=Sat
  color: string;
}

const recurringEvents: RecurringEvent[] = [
  {
    id: 'friday',
    title: '금요일, 퇴근하고 바로 가는 날',
    description:
      '일이 끝나는 시각이 저마다 달라 늦게 모이는 날입니다. 저녁 식사 자리를 먼저 정하고 거기서 함께 옮기면 덜 엇갈립니다. 자리가 있는지는 낮에 전화로 물어 두세요.',
    dayLabel: '금요일',
    dayNumbers: [5],
    color: '#D4A574',
  },
  {
    id: 'saturday',
    title: '토요일, 가장 늦게까지 노는 날',
    description:
      '금요일과 토요일에는 한두 시간 더 늦게 닫는 가게가 있습니다. 가게 쪽에 「금·토」 시각을 따로 적어 두었습니다. 사람이 많은 날이니 돌아올 차편을 먼저 정하세요.',
    dayLabel: '토요일',
    dayNumbers: [6],
    color: '#C49A6C',
  },
  {
    id: 'weekday',
    title: '화요일부터 목요일, 넓게 앉는 날',
    description:
      '자리를 고르기 쉬운 날입니다. 대신 평일에 쉬는 가게와 일찍 닫는 가게가 있으니 여는지부터 확인하세요. 클럽은 금·토에만 여는 곳도 있습니다.',
    dayLabel: '화 · 수 · 목요일',
    dayNumbers: [2, 3, 4],
    color: '#B08A5C',
  },
];

function buildCalendar(year: number, month: number) {
  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const weeks: (number | null)[][] = [];
  let week: (number | null)[] = new Array(firstDay).fill(null);

  for (let d = 1; d <= daysInMonth; d++) {
    week.push(d);
    if (week.length === 7) {
      weeks.push(week);
      week = [];
    }
  }
  if (week.length > 0) {
    while (week.length < 7) week.push(null);
    weeks.push(week);
  }
  return weeks;
}

function getEventColorsForDay(dayOfWeek: number): string[] {
  return recurringEvents
    .filter((e) => e.dayNumbers.includes(dayOfWeek))
    .map((e) => e.color);
}

const MONTH_NAMES = [
  '1월', '2월', '3월', '4월', '5월', '6월',
  '7월', '8월', '9월', '10월', '11월', '12월',
];
const DAY_HEADERS = ['일', '월', '화', '수', '목', '금', '토'];

export default function EventsPage() {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth();
  const weeks = buildCalendar(year, month);
  const today = now.getDate();

  useOgMeta({
    title: '금요일과 토요일, 밤은 언제부터 달아오를까',
    description: '요일마다 밤이 어떻게 다른지 달력으로 봅니다. 금요일과 토요일에 사람이 모이는 때, 평일에 한가하게 놀기 좋은 때를 견줘 보고 약속 날짜를 고르세요. 가게마다 여는 날이 다르니 출발 전에 한 번 더 물어보세요.',
    image: '/og/default.jpg',
    url: '/events',
  });

  return (
    <div className="px-4 py-8" style={{ maxWidth: 480, margin: '0 auto' }}>
      {/* Breadcrumb */}
      <nav className="text-xs text-[#555555] mb-4 flex items-center">
        <Link to="/" target="_blank" rel="noopener noreferrer" className="hover:text-accent min-h-[44px] inline-flex items-center">
          홈
        </Link>
        <span className="mx-1">/</span>
        <span className="text-[#111111] font-semibold">요일 달력</span>
      </nav>

      <h1 className="text-2xl font-extrabold text-[#111111] mb-2">요일마다 다른 밤</h1>
      <p className="text-base text-[#333333] leading-relaxed mb-6">
        어느 날 만날지 정하기 좋게 요일마다 색을 달리했습니다. 가게마다 여는 날이 다르니 고른 뒤에 한 번 물어보세요.
      </p>

      {/* Calendar */}
      <section className="mb-8">
        <h2 className="text-xl font-extrabold text-[#111111] mb-4">
          {year}년 {MONTH_NAMES[month]}
        </h2>
        <div className="grid grid-cols-7 text-center text-xs font-bold text-[#555555] mb-2">
          {DAY_HEADERS.map((d) => (
            <div key={d} className="py-1">
              {d}
            </div>
          ))}
        </div>
        {weeks.map((week, wi) => (
          <div key={wi} className="grid grid-cols-7 text-center">
            {week.map((day, di) => {
              if (day === null) {
                return <div key={di} className="py-2" />;
              }
              const dayOfWeek = new Date(year, month, day).getDay();
              const colors = getEventColorsForDay(dayOfWeek);
              const isToday = day === today;
              return (
                <div
                  key={di}
                  className="py-2 relative"
                  style={{
                    fontWeight: isToday ? 800 : 500,
                    color: isToday ? '#D4A574' : '#333333',
                    fontSize: 14,
                  }}
                >
                  {day}
                  {colors.length > 0 && (
                    <div className="flex justify-center gap-0.5 mt-0.5">
                      {colors.map((c, ci) => (
                        <span
                          key={ci}
                          className="inline-block w-1.5 h-1.5 rounded-full"
                          style={{ backgroundColor: c }}
                        />
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        ))}
      </section>

      {/* 요일 안내 */}
      <section className="mb-8">
        <h2 className="text-xl font-extrabold text-[#111111] mb-4">요일을 고르는 법</h2>
        <div className="space-y-3">
          {recurringEvents.map((evt) => (
            <div
              key={evt.id}
              className="p-4 bg-white border-2 border-rosegold rounded-xl"
            >
              <div className="flex items-center gap-2 mb-2">
                <span
                  className="inline-block w-3 h-3 rounded-full"
                  style={{ backgroundColor: evt.color }}
                />
                <span className="text-xs font-bold text-[#555555]">{evt.dayLabel}</span>
              </div>
              <h3 className="text-base font-extrabold text-[#111111] mb-1">{evt.title}</h3>
              <p className="text-base text-[#333333] leading-relaxed">{evt.description}</p>
            </div>
          ))}
        </div>
      </section>

      {/* CTA */}
      <div className="text-center mb-6">
        <a
          href={MAIN}
          target="_blank"
          rel="noopener noreferrer"
          className="main-hook-banner inline-block text-center px-6 py-3"
        >
          <p className="font-black text-base mb-1">오늘 여는 곳 찾기</p>
          <p className="text-sm opacity-80">놀쿨에서 더 보기 →</p>
        </a>
      </div>
    </div>
  );
}
