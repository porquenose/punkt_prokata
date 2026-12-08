// Бизнес-логика уведомлений и справочников
const { notificationRepo } = require('../repositories/notificationRepo');
const { recipientRepo } = require('../repositories/recipientRepo');

const notificationService = {
  async list(user) {
    if (user.role === 'staff') return [];
    const recipient = await recipientRepo.findByUserId(user.id);
    if (!recipient) return [];
    return notificationRepo.listByRecipient(recipient.id);
  },

  async markRead(user, ids) {
    if (!ids || !ids.length) return;
    const recipient = await recipientRepo.findByUserId(user.id);
    if (!recipient) return;
    const own = await notificationRepo.listByRecipient(recipient.id);
    const ownIds = own.filter(n => ids.includes(n.id)).map(n => n.id);
    if (ownIds.length) await notificationRepo.markRead(ownIds);
  },

  familyCategories: () => notificationRepo.listFamilyCategories(),
  documentsCatalog: () => notificationRepo.listDocumentsCatalog()
};

module.exports = { notificationService };
