const { app } = require('electron')
console.log('Electron app object:', app)
console.log('app.whenReady exists:', typeof app?.whenReady)
if (app && app.whenReady) {
  app.whenReady().then(() => {
    console.log('Electron is ready!')
    app.quit()
  })
} else {
  console.log('Failed to load Electron properly')
}