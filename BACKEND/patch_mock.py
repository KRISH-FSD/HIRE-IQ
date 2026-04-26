import os

file_path = r"e:\MINI PROJECT\HIREIQ\BACKEND\routes\mock_interview.py"

with open(file_path, "r", encoding="utf-8") as f:
    lines = f.readlines()

new_lines = []
for line in lines:
    # Patch start_session result part (keywords + id)
    if '"id":         q.id,' in line and 'questions": [' in lines[lines.index(line)-1]:
         new_lines.append(line)
         new_lines.append('                    "text":       q.question_text,\n')
         new_lines.append('                    "order":      q.order_num,\n')
         new_lines.append('                    "time_limit": q.time_limit_secs,\n')
         new_lines.append('                    "keywords":   q.suggested_keywords\n')
         continue
    if '"text":       q.question_text,' in line and '"id":         q.id,' in lines[lines.index(line)-1]:
        continue
    if '"order":      q.order_num,' in line and '"text":       q.question_text,' in lines[lines.index(line)-1]:
        continue
    if '"time_limit": q.time_limit_secs,' in line and '"order":      q.order_num,' in lines[lines.index(line)-1]:
        continue

    # Patch submit_answer adaptive part
    if 'next_q_text = pool.pop(0) if pool else "Can you elaborate on a related challenge you faced?"' in line:
        new_lines.append('            next_q_obj = pool.pop(0) if pool else {"text": "Can you elaborate on a related challenge you faced?", "bank_id": None}\n')
        new_lines.append('            if isinstance(next_q_obj, str):\n')
        new_lines.append('                next_q_text = next_q_obj\n')
        new_lines.append('                next_q_bank_id = None\n')
        new_lines.append('            else:\n')
        new_lines.append('                next_q_text = next_q_obj.get("text")\n')
        new_lines.append('                next_q_bank_id = next_q_obj.get("bank_id")\n')
        continue
    
    if 'suggested_keywords=next_q_keywords,' in line and 'InterviewQuestion' in lines[lines.index(line)-5]:
        new_lines.append(line)
        new_lines.append('                bank_id=next_q_bank_id,\n')
        continue

    new_lines.append(line)

with open(file_path, "w", encoding="utf-8") as f:
    f.writelines(new_lines)

print("Patch applied!")
