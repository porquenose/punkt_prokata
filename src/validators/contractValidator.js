// Валидация договора: срок ≤ 6 мес, не позднее 2-летия ребёнка
const { addMonths, isChildUnder2, ageYears } = require('../utils/dateCalc');

function validateContractDates({ start_date, end_date, child_birth_date }) {
  const errors = [];
  if (!start_date) errors.push('Укажите дату начала договора');
  if (!end_date) errors.push('Укажите дату окончания договора');
  if (start_date && end_date) {
    if (end_date < start_date) errors.push('Дата окончания раньше даты начала');
    const maxBySixMonths = addMonths(start_date, 6);
    if (end_date > maxBySixMonths) {
      errors.push('Срок договора не может превышать 6 месяцев');
    }
  }
  if (child_birth_date && end_date) {
    if (!isChildUnder2(child_birth_date, end_date)) {
      errors.push('Срок не может выходить за дату достижения ребёнком возраста 2 лет (сейчас ' + ageYears(child_birth_date, end_date) + ' года/лет)');
    }
  }
  return { valid: errors.length === 0, errors };
}

module.exports = { validateContractDates };
