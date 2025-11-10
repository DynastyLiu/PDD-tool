const { Notification } = require('electron')
const { AppTitle, IconPath } = require('../config')

async function sendNotification(args) {
  const {
    title = AppTitle,
    body,
    icon = IconPath,
    silent = false,
    sound = null,
    hasReply = false,
    subtitle = '',
    replyPlaceholder = '请输入回复内容',
    urgency = 'normal',
    timeoutType = 'default',
    closeButtonText = '关闭'
  } = args

  if (!body) {
    return { error: { message: '通知内容不能为空' } }
  }

  try {
    const permission = await Notification.requestPermission()
    if (permission !== 'granted') {
      return { error: { message: '未获得通知权限' } }
    }

    const notification = new Notification({
      title,
      body,
      icon,
      silent,
      sound,
      hasReply,
      subtitle,
      replyPlaceholder,
      urgency,
      timeoutType,
      closeButtonText
    })

    notification.show()

    notification.on('click', () => {
      console.log('通知被点击')
    })

    notification.on('close', () => {
      console.log('通知被关闭')
    })

    notification.on('error', (error) => {
      console.error('通知显示出错:', error)
    })

    return { success: true }
  } catch (error) {
    console.error('发送通知时出错:', error)
    return { error: { message: error.message } }
  }
}

module.exports = {
  sendNotification
}