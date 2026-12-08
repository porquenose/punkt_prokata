// Расчёт рабочих дней и возраста (бизнес-правила сроков)

function isWeekend(d) {
  const day = d.getDay();
  return day === 0 || day === 6;
}

function addBusinessDays(dateStr, days) {
  const d = new Date(dateStr + 'T00:00:00Z');
  let added = 0;
  while (added < days) {
    d.setUTCDate(d.getUTCDate() + 1);
    if (!isWeekend(d)) added++;
  }
  return d.toISOString().slice(0, 10);
}

function diffBusinessDays(fromStr, toStr) {
  const from = new Date(fromStr + 'T00:00:00Z');
  const to = new Date(toStr + 'T00:00:00Z');
  let count = 0;
  const cur = new Date(from);
  while (cur < to) {
    if (!isWeekend(cur)) count++;
    cur.setUTCDate(cur.getUTCDate() + 1);
  }
  return count;
}

function addMonths(dateStr, months) {
  const d = new Date(dateStr + 'T00:00:00Z');
  const day = d.getUTCDate();
  d.setUTCMonth(d.getUTCMonth() + months);
  if (d.getUTCDate() < day) d.setUTCDate(0); // конец месяца при переполнении
  return d.toISOString().slice(0, 10);
}

function ageYears(birthDate, onDate) {
  const on = onDate ? new Date(onDate + 'T00:00:00Z') : new Date();
  const b = new Date(birthDate + 'T00:00:00Z');
  let age = on.getUTCFullYear() - b.getUTCFullYear();
  const m = on.getUTCMonth() - b.getUTCMonth();
  if (m < 0 || (m === 0 && on.getUTCDate() < b.getUTCDate())) age--;
  return age;
}

// Ребёнку меньше 2 лет на дату (до дня достижения возраста 2 лет включительно — право действует)
function isChildUnder2(birthDate, onDate) {
  return ageYears(birthDate, onDate) < 2;
}

module.exports = { addBusinessDays, diffBusinessDays, addMonths, ageYears, isChildUnder2 };
