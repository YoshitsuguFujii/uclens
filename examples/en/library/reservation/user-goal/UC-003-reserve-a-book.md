---
tags: [notification, identity]
---

# UC-003: Reserve a book

- Scope: Komorebi Library lending system
- Level: User goal
- Primary actor: Member
- Stakeholders and interests:
  - Member: knows that the book will come, and is told when it does
  - People who reserved earlier: nobody overtakes them
  - Librarian: does not have to remember promises about missing books
- Minimal guarantees: The order of earlier reservations does not change
- Success guarantees: The reservation is recorded in the order it was made, and the member knows their place in line
- Trigger: The member finds that a book is not on the shelf

## Main Success Scenario

1. The member names the book.
2. The system shows when the book is likely to be free and how many people are waiting.
3. The member asks to reserve it.
4. The system [identifies the member](../../subfunction/UC-005-identify-the-member.md).
5. The system records the reservation, and shows the member's place in line and how they will be told.

## Extensions

1a. The library does not own the book:
  1a1. The system asks other libraries whether they have it.
  1a2. Another library agrees to lend it. The system shows how many days it will take. Continue at step 3.
  1a2a. No library can lend it, or none answers:
    1a2a1. The system says that the book cannot be obtained and that the member can suggest buying it. The use case fails.

2a. The book is on the shelf after all:
  2a1. The system shows where it is.
  2a2. The member goes to get it without reserving it. The use case fails.

4a. The member could not be identified:
  4a1. The system says that nothing can be reserved and that the member can register at the desk. The use case fails.

5a. The member has already reserved the same book:
  5a1. The system shows the place in line of the earlier reservation, which stays as it is. The use case succeeds.

## Related information

- Secondary actors: Other libraries, Notification service, Librarian
- Parent use case: [UC-001](../../summary/UC-001-read-a-book.md) step 1
- Rules: How long a book is held follows the [lending rules](../../lending/lending-rules.md)
