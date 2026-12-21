import {sqliteTable,text,integer} from 'drizzle-orm/sqlite-core'
export const cases = sqliteTable('cases',{
 id:text().primaryKey(), session:text().notNull(), created:integer().notNull(),
 message:text().notNull(), level:text().notNull(), owner:text().notNull(),
 reply:text().notNull(), status:text().notNull(), ref:text(), routing:text()
})

export const quota=sqliteTable('quota',{
 id:integer().primaryKey(), minute:integer().notNull(), used:integer().notNull()
})
