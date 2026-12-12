-- 106: email resmi admin@sineverse.online menggantikan sineverse.id@gmail.com di teks publik DB
update public.ai_faq set answer = replace(answer, 'sineverse.id@gmail.com', 'admin@sineverse.online')
 where answer like '%sineverse.id@gmail.com%';
update public.ai_knowledge_base set content = replace(content, 'sineverse.id@gmail.com', 'admin@sineverse.online')
 where content like '%sineverse.id@gmail.com%';
