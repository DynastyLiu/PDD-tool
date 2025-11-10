const Datastore = require('nedb')
const path = require('path')
const { app } = require('electron')

const databases = {}

// 延迟获取userData目录
function getUserDataDir() {
  if (app) {
    return app.getPath('userData')
  } else {
    return path.join(__dirname, '../../data')
  }
}

function getDatabase(dbName) {
  if (!databases[dbName]) {
    const userDataDir = getUserDataDir()
    const dbFilePath = path.join(userDataDir, `${dbName}.nedb`)
    console.log('数据库文件路径:', dbFilePath)
    databases[dbName] = new Datastore({ filename: dbFilePath, autoload: true })
  }
  return databases[dbName]
}

function init() {
  // 初始化所有数据库
  getDatabase('shops')
  getDatabase('statistics')
  getDatabase('operations')
  getDatabase('shop_groups')
  getDatabase('operation_logs')
  getDatabase('users')
  getDatabase('roles')
  getDatabase('permissions')
  getDatabase('user_roles')
  getDatabase('role_permissions')
  // 推广订单相关表
  getDatabase('affiliate_orders')
  getDatabase('affiliate_sync_checkpoint')
  // 商品缓存相关表
  getDatabase('product_cache')          // 商品缓存表
  getDatabase('user_favorites')        // 用户收藏商品表
  getDatabase('search_history')        // 搜索历史表
  console.log('数据库初始化完成')
}

async function handleRequest(args) {
  const { dbName, cmd } = args
  if (!dbName) {
    throw new Error('Missing dbName in args')
  }

  const db = getDatabase(dbName)

  return new Promise((resolve, reject) => {
    switch (cmd) {
      case 'search':
        db.find({}, (err, docs) => {
          if (err) return reject(err)
          docs.sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
          resolve(docs)
        })
        break

      case 'insert':
        const insertDoc = {
          ...args.row,
          createdAt: new Date(),
          updatedAt: new Date()
        }
        db.insert(insertDoc, (err, newDoc) => {
          if (err) reject(err)
          else resolve(newDoc)
        })
        break

      case 'update':
        const updateDoc = {
          ...args.row,
          updatedAt: new Date()
        }
        db.update({ _id: args.row._id }, updateDoc, {}, (err, numReplaced) => {
          if (err) reject(err)
          else resolve(numReplaced)
        })
        break

      case 'findById':
        db.findOne({ _id: args.id }, (err, doc) => {
          if (err) reject(err)
          else resolve(doc)
        })
        break

      case 'delete':
        db.remove({ _id: args.id }, {}, (err, numRemoved) => {
          if (err) reject(err)
          else {
            db.persistence.compactDatafile()
            resolve(numRemoved)
          }
        })
        break

      case 'findLimit':
        let query = db.find(args.query || {})
        if (args.sort && Object.keys(args.sort).length) {
          query = query.sort(args.sort)
        }
        query.skip(args.skip || 0).limit(args.limit || 50).exec((err, docs) => {
          if (err) reject(err)
          else resolve(docs)
        })
        break

      case 'count':
        db.count(args.query || {}).exec((err, count) => {
          if (err) reject(err)
          else resolve(count)
        })
        break

      default:
        reject(new Error(`Unknown command: ${cmd}`))
    }
  })
}

module.exports = {
  init,
  handleRequest,
  getDatabase
}