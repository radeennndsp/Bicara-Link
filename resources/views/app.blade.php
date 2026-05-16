<!DOCTYPE html>
<html lang="id" class="dark">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <meta name="description" content="BicaraLink — Suara untuk Semua Orang. Real-time Indonesian Sign Language (BISINDO/SIBI) to text and speech converter powered by Gemini AI.">
    <meta name="keywords" content="BISINDO, SIBI, bahasa isyarat, tuna rungu, aksesibilitas, AI, BicaraLink">
    <meta name="author" content="BicaraLink Team">
    <meta property="og:title" content="BicaraLink — Suara untuk Semua Orang">
    <meta property="og:description" content="Real-time sign language interpretation powered by advanced AI. Built for the deaf and hard-of-hearing community in Indonesia.">
    <meta property="og:type" content="website">
    <meta name="theme-color" content="#0A0A0A">
    <title>BicaraLink — Suara untuk Semua Orang</title>
    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700;800;900&display=swap" rel="stylesheet">
    <meta name="csrf-token" content="{{ csrf_token() }}">

    {{-- Pass config to React without exposing secrets --}}
    <script>
        window.__BICARA_CONFIG__ = {
            flaskApiUrl: "{{ env('FLASK_API_URL', 'http://localhost:5000') }}",
            appVersion: "1.0.0",
            locale: "id-ID"
        };
    </script>

    @viteReactRefresh
    @vite(['resources/css/app.css', 'resources/js/app.jsx'])
</head>
<body id="bicaralink-root">
    <div id="app"></div>
</body>
</html>
