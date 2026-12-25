# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- Developers and students who have a resume and want a portfolio site they can share.
- Recruiters who open that shared link without an account, and who also judge the people
  who built this product by how the product looks and behaves.

## Product Purpose

YourStory AI turns an uploaded resume (PDF or DOCX) plus details the person adds into a
portfolio website with its own address, ready to share. Success: a person goes from signup
to a shared link in minutes, and a recruiter who sees either the product or a portfolio
thinks the builders are worth hiring.

## Positioning

Point at any part of the page and say what should change; keep or discard the result.
Facts come only from the resume or the person: nothing is made up.

## Operating Context

Sign up with email and password (no codes, no confirmation mail), upload a resume, check
what was read, pick a template, edit, publish, copy the link.

## Capabilities and Constraints

- Next.js, TypeScript, Tailwind. Two databases: the built-in JSON file database
  (`LOCAL_DATABASE`) or Supabase.
- Fifteen portfolio templates sharing one content model.
- Without an AI model, resumes are read with fixed rules and AI editing is unavailable.
- GitHub import needs a GitHub App that is not set up yet.
- Sharing links to other people needs the app running on a host they can reach.
- No personal or team names are shown on the site.

## Brand Commitments

- Name: YourStory AI.
- Cool mist light surfaces, navy dark surfaces, cobalt for actions. Highlighter yellow
  means one thing only: an AI change or selection.
- No invented 3D geometry. Existing licensed components and assets only, credited in
  `docs/ASSET_CREDITS.md`.

## Evidence on Hand

- A working product: the live editor demo, live template previews, the test suite.
- Sample portfolio content for a fictional person in `src/lib/portfolio/sample.ts`.
- No users, testimonials, customer logos, statistics or press. None may be invented.

## Product Principles

1. Show the product doing its job rather than describing it.
2. Never invent facts about a person.
3. The person stays in control of every change.
4. The recruiter's view is fast, readable and needs no account.
