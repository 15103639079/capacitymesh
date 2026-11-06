CREATE TABLE official_designations (
 email TEXT PRIMARY KEY,
 user_id TEXT UNIQUE REFERENCES users(id),
 status TEXT NOT NULL CHECK(status IN ('pending','active')),
 display_name TEXT NOT NULL
);
INSERT INTO official_designations(email,status,display_name)
VALUES ('1355714980@qq.com','pending','weavetoken 官方');
