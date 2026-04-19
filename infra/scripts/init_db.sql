-- CloudOffice 데이터베이스 초기화
CREATE DATABASE IF NOT EXISTS cloudoffice CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE cloudoffice;

-- 사용자
CREATE TABLE IF NOT EXISTS users (
    id          BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    email       VARCHAR(255) NOT NULL UNIQUE,
    name        VARCHAR(100) NOT NULL,
    avatar_url  VARCHAR(512),
    password_hash VARCHAR(255) NOT NULL,
    is_active   BOOLEAN DEFAULT TRUE,
    created_at  DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at  DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    del_yn      CHAR(1) DEFAULT 'N'
);

-- 문서
CREATE TABLE IF NOT EXISTS documents (
    id          BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    owner_id    BIGINT UNSIGNED NOT NULL,
    title       VARCHAR(500) NOT NULL DEFAULT '제목 없음',
    doc_type    ENUM('doc','sheet','slide') NOT NULL,
    content_key VARCHAR(512),
    thumb_key   VARCHAR(512),
    size_bytes  BIGINT DEFAULT 0,
    is_public   BOOLEAN DEFAULT FALSE,
    created_at  DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at  DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    del_yn      CHAR(1) DEFAULT 'N',
    FOREIGN KEY (owner_id) REFERENCES users(id)
);

-- 공유 권한
CREATE TABLE IF NOT EXISTS shares (
    id          BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    document_id BIGINT UNSIGNED NOT NULL,
    user_id     BIGINT UNSIGNED,
    share_token VARCHAR(128) UNIQUE,
    permission  ENUM('view','comment','edit') NOT NULL DEFAULT 'view',
    expires_at  DATETIME,
    created_at  DATETIME DEFAULT CURRENT_TIMESTAMP,
    del_yn      CHAR(1) DEFAULT 'N',
    FOREIGN KEY (document_id) REFERENCES documents(id),
    FOREIGN KEY (user_id) REFERENCES users(id)
);

-- 리비전
CREATE TABLE IF NOT EXISTS revisions (
    id          BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    document_id BIGINT UNSIGNED NOT NULL,
    user_id     BIGINT UNSIGNED NOT NULL,
    snapshot_key VARCHAR(512),
    message     VARCHAR(255),
    created_at  DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (document_id) REFERENCES documents(id),
    FOREIGN KEY (user_id) REFERENCES users(id)
);

-- 댓글
CREATE TABLE IF NOT EXISTS comments (
    id          BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    document_id BIGINT UNSIGNED NOT NULL,
    user_id     BIGINT UNSIGNED NOT NULL,
    parent_id   BIGINT UNSIGNED,
    anchor_json JSON,
    body        TEXT NOT NULL,
    resolved    BOOLEAN DEFAULT FALSE,
    created_at  DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at  DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    del_yn      CHAR(1) DEFAULT 'N',
    FOREIGN KEY (document_id) REFERENCES documents(id),
    FOREIGN KEY (user_id) REFERENCES users(id)
);

-- 알림
CREATE TABLE IF NOT EXISTS notifications (
    id          BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    user_id     BIGINT UNSIGNED NOT NULL,
    actor_id    BIGINT UNSIGNED NOT NULL,
    type        ENUM('mention','share_invite','comment_reply','doc_shared') NOT NULL,
    document_id BIGINT UNSIGNED,
    comment_id  BIGINT UNSIGNED,
    payload     JSON,
    is_read     BOOLEAN DEFAULT FALSE,
    created_at  DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id),
    FOREIGN KEY (actor_id) REFERENCES users(id),
    FOREIGN KEY (document_id) REFERENCES documents(id)
);

-- 인덱스
CREATE INDEX IF NOT EXISTS idx_documents_owner    ON documents(owner_id, del_yn);
CREATE INDEX IF NOT EXISTS idx_documents_type     ON documents(doc_type, del_yn);
CREATE INDEX IF NOT EXISTS idx_shares_document    ON shares(document_id, del_yn);
CREATE INDEX IF NOT EXISTS idx_shares_token       ON shares(share_token);
CREATE INDEX IF NOT EXISTS idx_revisions_document ON revisions(document_id, created_at);
CREATE INDEX IF NOT EXISTS idx_comments_document  ON comments(document_id, del_yn);
CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id, is_read, created_at);
