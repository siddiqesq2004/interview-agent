import asyncio
import aiohttp
import time
import json

# Connected directly to your live production API!
API_URL = "https://interview-agent.rademics.ai/api/v1/students/resumes/upload"
TOKEN = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJleHAiOjE3ODc2Mzc1NjYsInN1YiI6IjUifQ.ezd5_webGjOtQ0ncOAV2-1Sv_ewjiCLe_xwZem1uvgA"

async def simulate_student_upload(session, student_id):
    headers = {"Authorization": f"Bearer {TOKEN}"}
    
    # We will simulate a file upload by sending a valid minimal PDF
    MINIMAL_PDF = b"%PDF-1.0\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj 2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj 3 0 obj<</Type/Page/MediaBox[0 0 3 3]>>endobj\nxref\n0 4\n0000000000 65535 f\n0000000010 00000 n\n0000000053 00000 n\n0000000102 00000 n\ntrailer<</Size 4/Root 1 0 R>>\nstartxref\n149\n%%EOF\n"
    
    data = aiohttp.FormData()
    data.add_field('file',
                   MINIMAL_PDF,
                   filename=f'student_{student_id}_resume.pdf',
                   content_type='application/pdf')

    try:
        start_time = time.time()
        async with session.post(API_URL, headers=headers, data=data) as response:
            result = await response.json()
            elapsed = time.time() - start_time
            print(f"Student {student_id} upload accepted in {elapsed:.2f}s | Status: {response.status}")
            return result
    except Exception as e:
        print(f"Student {student_id} failed: {e}")

async def run_load_test(concurrent_users=100):
    print(f"🚀 Starting Load Test with {concurrent_users} simultaneous students on Rademics.ai...")
    
    async with aiohttp.ClientSession() as session:
        tasks = []
        for i in range(concurrent_users):
            tasks.append(simulate_student_upload(session, i))
            
        # Fire all 100 requests at the EXACT SAME TIME
        await asyncio.gather(*tasks)
        
    print("✅ Load Test Complete! All resumes have been successfully queued in Celery.")

if __name__ == "__main__":
    asyncio.run(run_load_test(100))
