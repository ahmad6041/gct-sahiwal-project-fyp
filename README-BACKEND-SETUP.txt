1. cd ./backend
2. npm run dev (for running the server)
3. http://localhost:5000/login.html 
4. & "C:\Program Files\MySQL\MySQL Server 8.4\bin\mysql.exe" -h localhost -P 3306 -u gct_user -p (for entering in myaql)
5. SQL Detail
   username = gct-admin or gct admin
   Password=gctAdmin040@2026
6. Admin login
    email= admin@gctsahiwal.com
    username= Admin
    Password= Admingct040@
7. JWT_SECRET=REPLACE_WITH_A_RANDOM_SECRET_AT_LEAST_32_CHARACTERS (for jwt token)Show all databases



database command
1. Show all databases (SHOW DATABASES;)
2. Select your GCT database (USE gct_sahiwal;)
3. Show all tables (SHOW TABLES;)

View table structure
1. For users: (DESCRIBE users;)
2. For admissions: (DESCRIBE admissions;)
3. For notices: (DESCRIBE notices;)

View database records
1. Users:(SELECT id, full_name, role, status FROM users;)
2. Students: (SELECT * FROM students;)
3. Admissions:(SELECT * FROM admissions;)
4. Notices: (SELECT * FROM notices;)


Check database size 
(SELECT
    table_name,
    ROUND((data_length + index_length) / 1024 / 1024, 2) AS size_mb
FROM information_schema.tables
WHERE table_schema = 'gct_sahiwal';)
