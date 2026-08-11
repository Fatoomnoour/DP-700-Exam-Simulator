import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";
export const attempts=sqliteTable("attempts",{id:integer("id").primaryKey({autoIncrement:true}),userKey:text("user_key").notNull(),score:integer("score").notNull(),total:integer("total").notNull(),mode:text("mode").notNull(),date:text("date").notNull(),areas:text("areas").notNull()});
export const learnerState=sqliteTable("learner_state",{userKey:text("user_key").primaryKey(),stateJson:text("state_json").notNull(),updatedAt:text("updated_at").notNull()});
