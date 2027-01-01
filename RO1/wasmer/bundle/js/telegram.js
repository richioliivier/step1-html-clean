// Telegram notification helper for RO1
// DO NOT echo secrets - load them from localStorage

function sendTelegramNotification(message) {
  var botToken = localStorage.getItem('telegram_bot_token');
  var chatId = localStorage.getItem('telegram_chat_id');

  if (!botToken || !chatId) {
    console.warn('Telegram not configured - missing bot token or chat ID');
    return;
  }

  var url = 'https://api.telegram.org/bot' + botToken + '/sendMessage';
  var data = {
    chat_id: chatId,
    text: '[RO1] ' + message
  };

  return fetch(url, {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify(data)
  })
    .then(function(response) {
      if (!response.ok) return response.json().then(err => { throw err; });
      return response.json();
    })
    .then(function(data) {
      console.log('Telegram notification sent: ' + data.ok);
      return data;
    })
    .catch(function(err) {
      console.warn('Telegram notification failed: ' + err.message);
      throw err;
    });
}

// Initialize Telegram config from .env
function initTelegram() {
  fetch('/opt/data/.env')
    .then(response => {
      if (!response.ok) throw new Error('Failed to load .env');
      return response.text();
    })
    .then(envText => {
      var lines = envText.split('\n');
      var botToken = '';
      var chatId = '';
      lines.forEach(function(line) {
        var match = line.match(/^TELEGRAM_BOT_TOKEN=(.+)$/);
        if (match) botToken = match[1].trim();
        match = line.match(/^TELEGRAM_CHAT_ID=(.+)$/);
        if (match) chatId = match[1].trim();
      });
      
      if (botToken) {
        localStorage.setItem('telegram_bot_token', botToken);
        console.log('Telegram bot token loaded (masked)');
      }
      if (chatId) {
        localStorage.setItem('telegram_chat_id', chatId);
        console.log('Telegram chat ID loaded');
      }
      
      if (botToken && chatId) {
        console.log('Telegram configured successfully');
      }
    })
    .catch(function(err) {
      console.warn('Failed to load Telegram config: ' + err.message);
    });
}
