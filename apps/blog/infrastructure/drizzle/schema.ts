// Mirrors the existing production database (created via the Prisma migrations).
// Table names, enum type names, and constraint/index/FK names are pinned to the
// values Prisma generated so a future `drizzle-kit pull` then `drizzle-kit
// generate` reports an empty diff (the schema-continuity safety gate for #255).
import { relations, sql } from 'drizzle-orm';
import {
  bigint,
  boolean,
  check,
  foreignKey,
  index,
  integer,
  pgEnum,
  pgTable,
  primaryKey,
  serial,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';

export const sourceEnum = pgEnum('Source', ['NOTION', 'MARKDOWN']);

export const typeEnum = pgEnum('Type', ['ARTICLE', 'PAGE']);

export const statusEnum = pgEnum('Status', [
  'IDEA',
  'DRAFT',
  'PREVIEW',
  'PUBLISHED',
  'ARCHIVED',
]);

export const categoryEnum = pgEnum('Category', [
  'ENGINEERING',
  'DESIGN',
  'DATA_SCIENCE',
  'LIFE_STYLE',
  'OTHER',
]);

export const authors = pgTable(
  'Author',
  {
    id: serial('id'),
    uuid: text('uuid').notNull(),
    name: text('name').notNull(),
    avatarUrl: text('avatarUrl'),
    createdAt: timestamp('created_at', {
      withTimezone: true,
      mode: 'date',
    })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', {
      withTimezone: true,
      mode: 'date',
    }).notNull(),
  },
  (table) => [
    primaryKey({ name: 'Author_pkey', columns: [table.id] }),
    uniqueIndex('Author_uuid_key').on(table.uuid),
  ]
);

export const posts = pgTable(
  'Post',
  {
    id: serial('id'),
    uuid: text('uuid').notNull(),
    source: sourceEnum('source').notNull().default('NOTION'),
    locale: text('locale').notNull().default('ja'),
    title: text('title').notNull(),
    content: text('content').notNull(),
    type: typeEnum('type').notNull().default('ARTICLE'),
    excerpt: text('excerpt').notNull(),
    imageUrl: text('imageUrl').notNull(),
    slug: text('slug').notNull(),
    status: statusEnum('status').notNull().default('DRAFT'),
    category: categoryEnum('category').notNull().default('OTHER'),
    tags: text('tags').array(),
    releaseDate: text('releaseDate').notNull(),
    revisionDate: text('revisionDate').notNull(),
    authorId: text('authorId').notNull(),
    createdAt: timestamp('created_at', {
      withTimezone: true,
      mode: 'date',
    })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', {
      withTimezone: true,
      mode: 'date',
    }).notNull(),
  },
  (table) => [
    primaryKey({ name: 'Post_pkey', columns: [table.id] }),
    uniqueIndex('Post_uuid_locale_key').on(table.uuid, table.locale),
    foreignKey({
      name: 'Post_authorId_fkey',
      columns: [table.authorId],
      foreignColumns: [authors.uuid],
    })
      .onDelete('restrict')
      .onUpdate('cascade'),
  ]
);

export const postsRelations = relations(posts, ({ one }) => ({
  author: one(authors, {
    fields: [posts.authorId],
    references: [authors.uuid],
  }),
}));

export const authorsRelations = relations(authors, ({ many }) => ({
  posts: many(posts),
}));

// Auth tables owned by better-auth (see infrastructure/auth/auth.ts and
// specs/auth.md). Column shape follows better-auth's generated defaults; only
// the DB table names are PascalCased to match `Author` / `Post`.
export const users = pgTable('User', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  email: text('email').notNull().unique(),
  emailVerified: boolean('email_verified').default(false).notNull(),
  image: text('image'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at')
    .defaultNow()
    .$onUpdate(() => new Date())
    .notNull(),
});

export const sessions = pgTable(
  'Session',
  {
    id: text('id').primaryKey(),
    expiresAt: timestamp('expires_at').notNull(),
    token: text('token').notNull().unique(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at')
      .$onUpdate(() => new Date())
      .notNull(),
    ipAddress: text('ip_address'),
    userAgent: text('user_agent'),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
  },
  (table) => [index('Session_userId_idx').on(table.userId)]
);

export const accounts = pgTable(
  'Account',
  {
    id: text('id').primaryKey(),
    accountId: text('account_id').notNull(),
    providerId: text('provider_id').notNull(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    accessToken: text('access_token'),
    refreshToken: text('refresh_token'),
    idToken: text('id_token'),
    accessTokenExpiresAt: timestamp('access_token_expires_at'),
    refreshTokenExpiresAt: timestamp('refresh_token_expires_at'),
    scope: text('scope'),
    password: text('password'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at')
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [index('Account_userId_idx').on(table.userId)]
);

export const verifications = pgTable(
  'Verification',
  {
    id: text('id').primaryKey(),
    identifier: text('identifier').notNull(),
    value: text('value').notNull(),
    expiresAt: timestamp('expires_at').notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at')
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [index('Verification_identifier_idx').on(table.identifier)]
);

export const usersRelations = relations(users, ({ many }) => ({
  sessions: many(sessions),
  accounts: many(accounts),
}));

export const sessionsRelations = relations(sessions, ({ one }) => ({
  user: one(users, {
    fields: [sessions.userId],
    references: [users.id],
  }),
}));

export const accountsRelations = relations(accounts, ({ one }) => ({
  user: one(users, {
    fields: [accounts.userId],
    references: [users.id],
  }),
}));

export const contactSubmissions = pgTable(
  'contact_submissions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    ipHash: text('ip_hash').notNull(),
    createdAt: timestamp('created_at', {
      withTimezone: true,
      mode: 'date',
    })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index('contact_submissions_ip_hash_created_at_idx').on(
      table.ipHash,
      table.createdAt
    ),
  ]
);

export const contentImports = pgTable('content_imports', {
  id: uuid('id').defaultRandom().primaryKey(),
  commitSha: text('commit_sha').notNull(),
  formatVersion: integer('format_version').notNull(),
  upsertedCount: integer('upserted_count').notNull(),
  unpublishedCount: integer('unpublished_count').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' })
    .notNull()
    .defaultNow(),
});

export const mediaTypeEnum = pgEnum('MediaType', ['IMAGE', 'VIDEO']);
export const affiliateTypeEnum = pgEnum('AffiliateType', [
  'BANNER',
  'PRODUCT',
  'TEXT',
  'SUB_PROVIDER',
]);

export const media = pgTable(
  'media',
  {
    id: uuid('id').primaryKey(),
    source: sourceEnum('source').notNull(),
    type: mediaTypeEnum('type').notNull(),
    name: text('name').notNull(),
    sourceFile: text('source_file'),
    sourceUrl: text('source_url'),
    targetUrl: text('target_url'),
    extension: text('extension'),
    width: bigint('width', { mode: 'number' }).notNull(),
    height: bigint('height', { mode: 'number' }).notNull(),
    archivedAt: timestamp('archived_at', { withTimezone: true, mode: 'date' }),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', {
      withTimezone: true,
      mode: 'date',
    }).notNull(),
  },
  (table) => [
    check(
      'media_has_source_check',
      sql`${table.sourceFile} IS NOT NULL OR ${table.sourceUrl} IS NOT NULL`
    ),
  ]
);

export const affiliates = pgTable(
  'affiliates',
  {
    id: uuid('id').primaryKey(),
    source: sourceEnum('source').notNull(),
    type: affiliateTypeEnum('type').notNull(),
    name: text('name').notNull(),
    targetUrl: text('target_url').notNull(),
    provider: text('provider').notNull(),
    providerColor: text('provider_color'),
    imageProvider: text('image_provider'),
    imageSourceUrl: text('image_source_url'),
    imageWidth: bigint('image_width', { mode: 'number' }),
    imageHeight: bigint('image_height', { mode: 'number' }),
    subProviderIds: uuid('sub_provider_ids').array(),
    archivedAt: timestamp('archived_at', { withTimezone: true, mode: 'date' }),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', {
      withTimezone: true,
      mode: 'date',
    }).notNull(),
  },
  (table) => [
    check(
      'affiliates_has_image_check',
      sql`${table.type} NOT IN ('BANNER', 'PRODUCT') OR (
        ${table.imageSourceUrl} IS NOT NULL AND ${table.imageWidth} IS NOT NULL
        AND ${table.imageHeight} IS NOT NULL
      )`
    ),
    check(
      'affiliates_has_provider_color_check',
      sql`${table.type} NOT IN ('PRODUCT', 'SUB_PROVIDER') OR ${table.providerColor} IS NOT NULL`
    ),
    check(
      'affiliates_has_product_fields_check',
      sql`${table.type} <> 'PRODUCT' OR (
        ${table.imageProvider} IS NOT NULL AND ${table.subProviderIds} IS NOT NULL
      )`
    ),
  ]
);
