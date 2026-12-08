// Валидация заявления: обязательные поля, возраст ребёнка, согласие на ОПД
const { isChildUnder2, ageYears } = require('../utils/dateCalc');

function validateApplication(data) {
  const errors = [];
  const isSubmit = data.action === 'submit';

  if (!data.child_full_name || !String(data.child_full_name).trim()) {
    errors.push('Укажите ФИО ребёнка');
  }
  if (!data.child_birth_date) {
    errors.push('Укажите дату рождения ребёнка');
  } else if (isChildUnder2(data.child_birth_date) === false) {
    errors.push('Право на услугу имеют семьи с детьми до 2 лет включительно');
  }
  if (!data.item_id) errors.push('Выберите предмет из каталога');
  if (!data.family_category) errors.push('Укажите категорию семьи');

  if (isSubmit) {
    if (!data.personal_data_consent) {
      errors.push('Необходимо согласие на обработку персональных данных');
    }
    if (!data.delivery_method) errors.push('Выберите способ получения решения');
    if (!data.documents || !data.documents.some(d => d.doc_group === 'passport')) {
      errors.push('Прикрепите скан паспорта заявителя');
    }
    if (!data.documents || !data.documents.some(d => d.doc_group === 'birth_certificate')) {
      errors.push('Прикрепите скан свидетельства о рождении ребёнка');
    }
    if (data.is_representative) {
      if (!data.rep_full_name || !data.rep_passport || !data.rep_phone) {
        errors.push('Заполните сведения о представителе');
      }
      if (!data.documents || !data.documents.some(d => d.doc_group === 'representative')) {
        errors.push('При подаче представителем обязателен документ, подтверждающий полномочия');
      }
    }
  }

  return { valid: errors.length === 0, errors };
}

module.exports = { validateApplication };
