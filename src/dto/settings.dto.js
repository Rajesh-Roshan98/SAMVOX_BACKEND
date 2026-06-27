const SettingsDTO = {
  toUpdateSettings: (body) => {
    const data = {};

    if (body.theme) data.theme = body.theme;
    if (body.notifications) data.notifications = body.notifications;
    if (body.privacy) data.privacy = body.privacy;

    return data;
  },
};

module.exports = SettingsDTO;