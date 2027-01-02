# AI Internship Finder

How do students decide whether to apply when they meet some of the qualifications in a job posting? I interviewed three users and built a browser prototype to explore how separating required and preferred qualifications affects that decision.

[View the prototype source](https://github.com/astawaye12-max/AI-Internship-Finder/blob/spec/internship-finder/Crestfield_AI_Internship_Adviser_Prototype.html) · [Explore the project files](https://github.com/astawaye12-max/AI-Internship-Finder/tree/spec/internship-finder) · [Inspect the job source tests](https://github.com/astawaye12-max/AI-Internship-Finder/tree/spec/internship-finder/phase0)

## Screenshot of the original prototype

![Original Crestfield AI Internship Adviser prototype showing a sample internship listing, scripted adviser guidance, and a decision feedback form](https://github.com/user-attachments/assets/c508d32f-1f0b-45e8-9d5d-6f27e1615ba4)

*Original ETI 200 coursework prototype, October 2026. The interface demonstrates a fictional internship listing, required versus preferred qualifications, adviser guidance, and a student decision form. This early version uses scripted guidance rather than a live AI model or live job data.*

## Try the prototype

1. Open the prototype source above, download the raw HTML file and open it in a browser.
2. Review a sample listing and decide whether you would apply. Record your confidence and reasoning.
3. Compare that experience with the guided version. It highlights requirements, points to the wording in the posting and flags uncertainty.

The exercise runs locally and lets you download your responses as JSON. It uses sample scenarios and never submits an application.

## Testing job sources

I explored two separate questions. Can the app retrieve postings from a specific employer? Can it discover jobs across employers a student has never considered? The Phase 0 scripts test employer feeds and compare Adzuna and JSearch for broader discovery.

The [development branch](https://github.com/astawaye12-max/AI-Internship-Finder/tree/spec/internship-finder) contains the prototype, scripts and design documents. Live search and personalized AI ranking are design goals for a future version.
