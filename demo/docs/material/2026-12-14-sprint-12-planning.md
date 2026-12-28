---
title: Sprint 12 planning
kind: meeting
date: 2026-12-14
from: files/Sprint 12 planning - 2026-12-14.vtt
mark: dd734bf6cc0d
---

0:04 Person 1: Good afternoon, everyone. Can you hear me?

0:07 Person 2: Yep, yep, I can hear you fine.

0:09 Person 3: Yes. Some rain, huh? Took me an hour and a half to get home yesterday.

0:15 Person 4: Same here. My son's got a fever, so if I disappear for a few minutes, that's why.

0:21 Person 1: Hope he feels better. Let's wait for Person 5… oh, there she is.

0:26 Person 5: Hi, sorry I'm late.

0:29 Person 1: No problem. Okay, let's go. Sprint 12 planning, the sprint runs from today, the 14th, to next Friday, the
23rd. No, sorry, Wednesday, the 23rd. I brought three topics: the order that hangs, removing an item from the cart, and
the store going blank. Starting with the order. Support got 42 tickets in November from people who clicked place order
and sat there looking at "Sending order", not knowing if they'd bought it or not. Olivia, from

1:06 Person 1: support, said that's half of what lands on her.

1:14 Person 3: Yeah, I know the one. The cart sends the order and waits for the response. If the API fails, nothing
handles the error, so the button stays stuck on "Sending order" forever.

1:29 Person 5: I can reproduce it every time. Take down the API, click place order, and there it is.

1:36 Person 1: So what do we do? Retry it automatically?

1:41 Person 3: I wouldn't retry on our own. If the API got the order and only the response got lost, retrying creates
two orders. Better to tell the person and let them decide.

1:55 Person 2: Agreed. Show a message and a try again button.

2:01 Person 1: Okay. And the message has to say the items are still in the cart, because that's the first thing people
ask support.

2:10 Person 3: It could be like this: "We couldn't send your order. Your items are still in your cart." And under it the
"Try again" button.

2:20 Person 1: Perfect, done. And how long do we wait before we show that? Like 30 seconds?

2:27 Person 2: Thirty is a lot, the person's already gone.

2:31 Person 5: To me ten seconds is already plenty.

2:35 Person 3: Ten works. The API normally responds in under a second.

2:40 Person 1: Ten seconds then. Agreed.

2:44 Person 5: Just one thing: if the person clicks try again and the first order did go through, it'll still duplicate.

2:53 Person 3: It will. To really fix it the API needs to recognize it's the same order, like a code we send along with
it. But that's on their side.

3:05 Person 1: And nobody from the API team is here today. I'll take it to them by Wednesday, the 16th, and we'll come
back to it at refinement. It stays open. Second topic. The customer can't remove just one item, they have to empty the
whole thing and start over.

3:23 Person 4: And since you're in there anyway, we could let them change the quantity too, with plus and minus.

3:29 Person 3: We could, but then it doesn't fit in this sprint along with the order.

3:34 Person 1: So this sprint it's just removing the item. Quantity goes to the next one.

3:39 Person 3: Done. A "Remove" button on each line.

3:43 Person 1: And with a confirmation first, like "are you sure?".

3:48 Person 5: Oh, I find it annoying to confirm just to remove a mug. It could be an "Undo" that goes away after like
five seconds.

3:57 Person 1: I like it. Put in the undo.

4:00 Person 3: Undo is more work than it looks, because I have to keep the previous state and the header needs to update
twice. I'd leave both out this sprint and we see if anybody complains.

4:14 Person 1: Okay, makes sense. No confirmation and no undo for now.

4:20 Person 3: Cool.

4:22 Person 5: And if you remove the last item, the empty cart notice shows up, right?

4:27 Person 3: Right, the same notice as today.

4:31 Person 1: Good. Third: the blank store. Person 2?

4:35 Person 2: So, when the cart goes down, the whole store disappears, not just the cart. It's because the counter up
in the header comes from the cart, the cart batch, and it's not inside the remote bound dairy, which is the protection
the storefront already has.

4:54 Person 4: The storefront holds up. If I take down the catalog, the notice shows and the rest keeps going.

5:00 Person 2: Right. The idea is to put the counter inside that same protection. Without the cart, the header shows
just the link, without the number.

5:10 Person 1: And do we need some kind of notice there?

5:13 Person 2: Not in the header, it looks ugly. Just the number goes away. Whoever clicks Cart sees the unavailable
notice that's already there.

5:22 Person 1: Done. That's the worst of the three, right? Because it takes down the whole store.

5:28 Person 5: It's the worst. I'd start with that one.

5:32 Person 2: I'll have it done by Wednesday, the 16th.

5:36 Person 4: While we're at it we could add free shipping over 100 dollars, everybody has it.

5:42 Person 1: That's a different conversation, it has to go through sales. Let's focus.

5:48 Person 5: About testing. The browser checkout test exists in the shell repo, but it doesn't run on its own on the
pull request. That's why nobody saw the blank store before we shipped.

6:01 Person 2: True. I'll put play right in the pipeline along with the header fix. It'll make the pull request about
three minutes slower.

6:11 Person 1: Fine by me.

6:13 Person 3: Go for it.

6:15 Person 5: And here's how I'll know it's done: with the API down, the message shows up within ten seconds, the items
stay and you can click try again. With the cart down, the store opens, the header shows up without the number and the
storefront works.

6:34 Person 1: Yes. And removing an item updates the total and the counter right away.

6:40 Person 3: Right. I'll deliver the order and the remove by Monday, the 21st, so Person 5 has time to test.

6:49 Person 5: Done. Thursday I'm leaving early, I have a doctor's appointment, but there's time.

6:55 Person 1: Great. Anything else? Oh, the price. Person 3 mentioned the other day that if the price changes after the
person put it in the cart, the screen shows the old one and the API charges the new one.

7:09 Person 3: Yeah. The screen uses the saved price and the API calculates with its own.

7:14 Person 1: That one I can't answer right now. We'd have to warn the customer, or hold the old price. I'll ask Legal
and we'll decide at refinement.

7:25 Person 4: Noted.

7:27 Person 1: So that's it. Thanks, everyone, have a good week.

7:31 Person 2: Bye, bye.
