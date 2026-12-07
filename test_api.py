import urllib.request, json, urllib.parse, os

queries = ['Software Engineer', 'Data Scientist', 'Product Manager', 'Frontend Developer', 'Backend Developer', 'Machine Learning Engineer']

for query in queries:
    url = 'https://jsearch.p.rapidapi.com/search-v2?' + urllib.parse.urlencode({'query': query, 'page': '1', 'num_pages': '1'})
    req = urllib.request.Request(url, headers={
        'x-rapidapi-key': os.environ['RAPIDAPI_KEY'],
        'x-rapidapi-host': 'jsearch.p.rapidapi.com'
    })

    try:
        response = urllib.request.urlopen(req)
        data = json.loads(response.read().decode('utf-8'))
        d = data.get('data', [])
        print(query, '-> Data length:', len(d))
    except Exception as e:
        print(query, '-> Error:', e)
