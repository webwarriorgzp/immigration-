# LinkedIn content plan: Anuj Kumar, BlazeThink

**Positioning:** AI automation for small businesses, from someone who has built their websites for 5+ years.

Your WordPress and Shopify experience is what makes your AI content believable. Most "AI automation" accounts have never shipped a client project. You have. So every pillar points back to the main one: you don't just talk about AI, you plug it into the website and tools a business already runs.

**The reader:** a small business owner or a solo developer. Busy, a little sceptical of AI hype, wants something they can use this week.

---

## 1. Pillars and weekly rhythm

| Pillar | Share | What it does for you |
|---|---|---|
| AI automation for business | 40% | Your main offer. Brings in clients. |
| Claude and ChatGPT hacks | 20% | Gets saved and shared. Grows followers. |
| WordPress issues and fixes | 15% | Proves you know the technical side. |
| Shopify tips | 10% | Reaches ecommerce owners, who spend the most on automation. |
| GitHub repos worth knowing | 15% | Reaches developers. They share it and send referrals. |

**Suggested week (4 posts):**
- **Mon:** AI automation (a workflow you built, or one they can copy)
- **Tue:** Claude/ChatGPT hack
- **Thu:** WordPress or Shopify (alternate weeks)
- **Sat:** GitHub repo or a behind-the-scenes look at one of your builds

Spend 15 minutes after each post replying to every comment. It matters as much as the post.

---

## 2. Research: the biggest WordPress problems right now

Pulled from 2026 reports. Most are vendor surveys with small samples, so use the numbers as direction, and quote the source when you use one in a post.

1. **Plugin security, by far.** Patchstack counted **11,334 new WordPress vulnerabilities in 2025, up 42% on 2024**. About **91% were in plugins, 9% in themes, and only 6 in WordPress core**. Patchstack also reports **46% weren't fixed by the time they were made public**. ([Patchstack](https://patchstack.com/whitepaper/state-of-wordpress-security-in-2026/), [summary on DEV](https://dev.to/cifi/43-wordpress-security-data-points-that-should-change-how-you-build-sites-in-2026-fjl))
2. **Keeping plugins and themes updated.** In a CloudLinux/WebPros agency survey, **65%** named it a top challenge, rising to **75%** for agencies with 100+ sites. ([Refact](https://refact.co/insights/wordpress/wordpress-website-maintenance))
3. **Plugin and theme bloat slowing sites down.** The same survey put it as the **#1 performance problem (59%)**. Cheap hosting is the other common cause. ([Programming Insider](https://programminginsider.com/wordpress-performance-in-2026-what-developers-are-getting-wrong-about-hosting/))
4. **No plan for when a site gets hacked.** Melapress surveyed 319 professionals in 2026. Among the developers (a small group of 91), **80% had dealt with at least one security incident**, and most of those didn't report having a recovery plan. ([Melapress](https://melapress.com/wordpress-security-survey-2026/), [developer benchmark](https://melapress.com/wordpress-developer-security-benchmark-2026/))
5. **Maintenance owners skip:** core updates, auditing old user accounts, testing backups.
6. **Unease in the community.** Developers worry about how the WordPress project is run. Worth knowing, but stay out of the politics on LinkedIn. ([WPOCC survey](https://thewpocc.org/state-of-the-community/))

**Content angle:** every one of these is a maintenance job that can be partly automated. Uptime alerts, update reports, backup checks, a monthly AI-written summary for the client. That's your bridge from WordPress to AI automation, and a retainer you can sell.

---

## 3. Posts, ready to use

Anything in [brackets] needs your real detail. Don't post a made-up number.

### AI AUTOMATION

#### A1. The five-minute enquiry

Most small businesses reply to a website enquiry the next morning.

By then, the customer has already called someone else.

Harvard Business Review studied this back in 2011. Companies that replied within an hour were nearly 7 times more likely to have a real conversation with the lead than companies that waited longer. Most companies waited much longer.

Nobody sits by their inbox all day. So here's the automation we set up for clients:

1. Someone fills in the website form.
2. AI reads it and sorts it: real lead, question, or spam.
3. For real leads, it drafts a personal reply and sends you a WhatsApp alert.
4. It adds the person to a Google Sheet or your CRM.
5. You check the draft, tap send, and reply in minutes, not hours.

Total running cost: [₹X / $X] a month. Setup: [X] hours.

The AI doesn't replace you. It just makes sure you're the first to reply, not the third.

---

#### A2. Don't automate this yet

The most common AI automation mistake I see:

Automating a process nobody can explain.

If you can't write a task down in five steps, AI can't do it. It will just do the confusing version faster.

Before you pay anyone (including us) to automate something, try this:

→ For one week, note every task you do more than twice.
→ Circle the ones that are mostly copying, sorting or writing the same kind of message.
→ For each circled task, write the steps on paper.

What's left is your automation list. Usually it's things like:

- Replying to the same five customer questions
- Moving enquiries from email into a spreadsheet
- Writing quotes from a template
- Chasing unpaid invoices
- Turning one blog post into social posts

Start with the one that takes the most hours and has the fewest exceptions.

The boring tasks pay back fastest.

---

#### A3. AI replies to reviews, a human hits send

Replying to Google reviews helps you rank locally.

Almost nobody does it consistently, because it's tedious.

Here's a setup that takes it from 10 minutes a day to about 30 seconds:

1. A new review comes in on your Google Business Profile.
2. An automation sends it to AI with your tone of voice and a few rules: thank them by name, mention the service they used, never argue, offer to fix it offline if it's negative.
3. The draft lands in your email or WhatsApp.
4. You read it, edit if needed, approve. It's posted.

The step people skip is step 4.

Never let AI publish to customers without a human check. One badly worded reply to an angry customer costs you more than every review you saved time on.

Automate the drafting. Keep the judgement.

---

### CLAUDE AND CHATGPT

#### C1. One file made Claude stop writing like AI

I installed one file into Claude this week.

Its writing stopped sounding like AI.

It's called a "skill": a plain text file that teaches Claude how to think about a specific job. This one is content-principles by Remy Gaskell, free on GitHub.

Most content prompts give AI a template: bold claim, numbered list, "follow for more". So every post sounds the same.

This file has no template. It teaches why people keep reading: each line has to make you want the next one, and a specific detail ("45 days ago") beats a vague one ("a while back").

I gave it a draft that opened with "In today's digital landscape…"

It cut that line, and rewrote the post around one real number.

To try it: paste the repo link into Claude Code and say "install this skill". On the Claude app, upload it as a skill in Settings.

Link in the first comment.

*(First comment: https://github.com/aiwithremy/content-principles)*

---

#### C2. Make the AI interview you first

The biggest upgrade to my AI prompts was one line at the end:

"Before you start, ask me 5 questions, one at a time."

Most people give ChatGPT or Claude a vague request and get a vague answer back. The AI fills every gap with an average guess.

When it asks first, you give it what only you know: your customer, your prices, the thing you'd never say.

Three more that work in both:

→ **Show, don't describe.** Paste two examples of your best writing and say "match this". It beats "write in a friendly tone" every time.
→ **Say what to avoid.** "No buzzwords. No 'in today's world'. Sentences under 15 words."
→ **Ask it to critique itself.** "Now find the three weakest lines and rewrite them."

Save your best version as a Project (Claude) or a custom GPT (ChatGPT), so you never type it again.

---

### WORDPRESS

#### W1. WordPress isn't the security problem

In 2025, security researchers found 11,334 new vulnerabilities in WordPress sites.

Only 6 were in WordPress itself.

The rest were in plugins (about 91%) and themes (about 9%). That's from Patchstack's 2026 report.

And this is the part that worries me: 46% of them had no fix available by the time they were made public.

So the question isn't "Is WordPress safe?"
It's "How many plugins am I trusting?"

What we do on every client site:

→ Delete plugins you don't use. Switched-off plugins still sit on the server.
→ Before installing a new one, check when it was last updated and how many sites use it.
→ Take automatic daily backups, stored somewhere other than your hosting account.
→ Test a restore once. A backup you've never restored is a guess.
→ Use a security plugin or firewall that patches known holes while you wait for the official fix.

Fewer plugins. Fresher plugins. Backups you've actually tested.

---

#### W2. Replace a plugin with 20 lines of code

Half the plugins on a typical small business site do one tiny job.

Hide the admin bar. Add a tracking script. Change the login logo.

Each one is another thing to update, and another way in. Agencies say keeping plugins updated is their biggest headache (65% in one 2026 survey).

Here's what we do now:

1. Ask Claude or ChatGPT: "Write a WordPress code snippet that [does the one job]. Explain each line."
2. Read the explanation. If you don't understand it, don't use it.
3. Add it with a snippets plugin (one plugin instead of five), on a staging copy first.
4. Test, then delete the old plugin.

[Real result: "On one client site we replaced X plugins this way. Load time went from Ys to Zs."]

One rule: AI-written code still needs a human who can read it. If that's not you, have your developer check it. It takes them five minutes.

---

### SHOPIFY

#### S1. The free automation tool on your Shopify admin

Most Shopify merchants are paying for apps that Shopify Flow does for free.

Flow is Shopify's built-in automation tool. It's included on most plans, and most stores never open it.

Five automations worth setting up today:

1. **Low stock alert:** email or Slack yourself when a product drops below 10 units.
2. **Tag your best customers:** anyone who spends over [amount] gets a "VIP" tag for special offers.
3. **Hold risky orders:** if Shopify marks an order high risk, hold it before fulfilment.
4. **Hide sold-out products:** unpublish them automatically, republish when restocked.
5. **Review request:** tag orders a week after delivery so your email tool can ask for a review.

Can't work out how to build one? Shopify's AI assistant, Sidekick, can now build automations from a plain-English request. Describe what you want and check what it makes.

Find Flow under Apps in your admin. Start with the low stock alert.

---

### GITHUB

#### G1. The automation tool I'd set up before paying for Zapier

Before you pay a monthly fee for every automation, look at n8n.

It's a workflow automation tool, like Zapier or Make. You connect your apps, and it moves data between them. It's on GitHub, and you can run it on your own server for free.

Why we use it for client work:

→ **No per-task pricing when you host it yourself.** Run 10 workflows or 10,000.
→ **AI built in.** You can drop an AI step into any workflow: summarise this email, sort this lead, draft this reply.
→ **Your data stays on your server.** That matters for clinics, lawyers and accountants.
→ **Hundreds of ready-made connections:** Gmail, Google Sheets, WhatsApp, Shopify, WordPress, Slack.

The catch: self-hosting means someone has to keep it running and updated. If that's not you, use their paid cloud version or get help setting it up.

Next week: three more repos that pair well with it, for scraping websites and controlling a browser with AI.

*(First comment: github.com/n8n-io/n8n. Check n8n's own licence terms before reselling it as a service.)*

---

## 4. Ideas for later posts

**AI automation**
- Your website chatbot answers from your own FAQ page, and hands over to a human when it doesn't know
- Pull invoice details out of PDFs into a spreadsheet automatically
- An AI-written monthly report for your website (traffic, enquiries, what changed)
- "What we refused to automate for a client, and why"
- Real cost breakdown of one automation: tools, hours, payback

**Claude / ChatGPT**
- Turn a voice note into a client proposal
- Use Claude Projects to keep everything about one client in one place
- One prompt that turns a long client email into a task list
- When to use Claude vs ChatGPT (your honest take, from client work)

**WordPress**
- What to do in the first hour after your site gets hacked
- Staging sites: why you never update plugins on the live site
- Why your WordPress site is slow (hosting, images, page builders)
- Automate your WordPress maintenance report with n8n

**Shopify**
- Test a theme change on part of your traffic before rolling it out to everyone (Shopify's Rollouts feature)
- Show the shipping cost before checkout (the top reason people abandon checkout)
- Use Sidekick for product descriptions, then edit them to sound like you

**GitHub**
- Firecrawl: turn any website into clean text for AI
- Browser Use: let AI fill in web forms for you
- A repo of the week series: one repo, one use case, every Saturday

---

## 5. Update your headline and About

Your headline and About should say the same thing as your posts. Otherwise people who like a post will visit your profile and find a different business.

**Headline (pick one):**
- AI automation for small businesses | WordPress & Shopify | Managing Director @ BlazeThink
- I help small businesses save hours with AI automation | 5+ years building WordPress & Shopify sites

**About:**

> I run BlazeThink. We help small businesses use AI to stop doing the same tasks by hand.
>
> For 5+ years we've built WordPress and Shopify websites. Now we connect them to AI: enquiries that get answered in minutes, reviews replied to in seconds, reports that write themselves.
>
> What we set up:
> → AI automations with n8n, Claude and ChatGPT
> → WordPress and Shopify sites that feed those automations
> → Website care: updates, backups and security, partly automated
>
> [One real result: "Last year we saved a [type of business] X hours a week by…"]
>
> On here I share AI automation workflows, Claude and ChatGPT tips, WordPress and Shopify fixes, and useful GitHub repos.
>
> If there's a task you do every day and hate, message me. I'll tell you honestly if it can be automated.

---

## Sources

- Patchstack, State of WordPress Security in 2026: https://patchstack.com/whitepaper/state-of-wordpress-security-in-2026/
- Summary of the Patchstack figures: https://dev.to/cifi/43-wordpress-security-data-points-that-should-change-how-you-build-sites-in-2026-fjl
- Melapress WordPress Security Survey 2026: https://melapress.com/wordpress-security-survey-2026/
- Melapress Developer Security Benchmark 2026: https://melapress.com/wordpress-developer-security-benchmark-2026/
- WordPress maintenance in 2026 (CloudLinux/WebPros figures): https://refact.co/insights/wordpress/wordpress-website-maintenance
- WordPress performance and hosting: https://programminginsider.com/wordpress-performance-in-2026-what-developers-are-getting-wrong-about-hosting/
- WPOCC State of the Community: https://thewpocc.org/state-of-the-community/
- Shopify Winter '26 Edition: https://www.shopify.com/news/winter-26-edition-merchant
- Trending AI/automation repos: https://www.firecrawl.dev/blog/best-github-repos
- HBR, "The Short Life of Online Sales Leads" (2011): https://hbr.org/2011/03/the-short-life-of-online-sales-leads
