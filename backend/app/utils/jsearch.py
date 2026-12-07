import requests
import urllib.parse
import os
from app.core.config import settings
from typing import List, Dict, Any

def search_jsearch_jobs(query: str, page: int = 1, num_pages: int = 1) -> List[Dict[Any, Any]]:
    """
    Calls the JSearch API on RapidAPI.
    Returns a list of job dictionaries.
    """
    api_key = settings.RAPIDAPI_KEY or os.getenv("JSEARCH_API_KEY")
    if not api_key or api_key.strip() == "":
        raise RuntimeError("RAPIDAPI_KEY is not configured")
    url = "https://jsearch.p.rapidapi.com/search-v2"    
    querystring = {
        "query": query,
        "page": str(page),
        "num_pages": str(num_pages),
        "date_posted": "week", # Only recent jobs
    }

    headers = {
        "X-RapidAPI-Key": api_key,
        "X-RapidAPI-Host": "jsearch.p.rapidapi.com"
    }

    try:
        response = requests.get(url, headers=headers, params=querystring, timeout=30)
        response.raise_for_status()
        data = response.json()
        # The new search-v2 schema has a "data" list
        inner_data = data.get("data", [])
        if not inner_data:
            return [{"error": f"API returned empty list for query '{query}'. Raw response: " + str(data)}]
        if isinstance(inner_data, dict):
            jobs = inner_data.get("jobs", [])
            if not jobs:
                return [{"error": f"API returned dict but no jobs for query '{query}'. Raw: " + str(data)}]
            return jobs
        return inner_data
    except Exception as e:
        import traceback
        return [{"error": traceback.format_exc()}]
        return [{"error": traceback.format_exc()}]

def parse_jsearch_job_to_db_schema(j_job: Dict[Any, Any]) -> Dict[str, Any]:
    """
    Maps JSearch JSON to our Job database schema.
    """
    job_id = j_job.get("job_id") or ""
    title = j_job.get("job_title") or "Unknown Title"
    company_name = j_job.get("employer_name") or "Unknown Company"
    location = f"{j_job.get('job_city') or ''}, {j_job.get('job_state') or ''}, {j_job.get('job_country') or ''}".strip(" ,")
    employment_type = j_job.get("job_employment_type") or "FULLTIME"
    description = j_job.get("job_description") or ""
    apply_link = j_job.get("job_apply_link") or ""
    
    # Try to extract skills or requirements from description if API doesn't provide it directly
    # Often JSearch has job_highlights
    highlights = j_job.get("job_highlights") or {}
    reqs = "\n".join(highlights.get("Qualifications", [])) if highlights else ""
    benefits = "\n".join(highlights.get("Benefits", [])) if highlights else ""
    
    if not reqs:
        reqs = "See description for requirements."
        
    salary_min = j_job.get("job_min_salary")
    salary_max = j_job.get("job_max_salary")
    salary_currency = j_job.get("job_salary_currency", "USD")
    salary_str = ""
    if salary_min and salary_max:
        salary_str = f"{salary_currency} {salary_min} - {salary_max}"
    elif salary_min:
        salary_str = f"{salary_currency} {salary_min}+"
        
    return {
        "title": title,
        "department": "Engineering" if "engineer" in title.lower() or "developer" in title.lower() else "General",
        "employment_type": employment_type,
        "work_mode": "REMOTE" if j_job.get("job_is_remote") else "ONSITE",
        "location": location or "Remote",
        "salary": salary_str,
        "vacancies": 1,
        "description": f"**Company:** {company_name}\n\n{description}",
        "requirements": reqs,
        "skills": title, # Usually title has main skill, we can refine this later
        "benefits": benefits,
        "source": "JSearch",
        "external_link": apply_link
    }
