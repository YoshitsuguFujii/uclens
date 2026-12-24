---
tags:
  - front desk/lending
  - overdue
  - identity
---

# UC-002: Borrow books

- Scope: Komorebi Library lending system
- Level: User goal
- Primary actor: Member
- Stakeholders and interests:
  - Member: takes the books home and knows when they are due
  - Librarian: can always tell who has which book
  - People waiting for a reserved book: their book is not lent to someone else
- Preconditions: The library's books are registered in the system as available for lending
- Minimal guarantees:
  - Every book handed to a member has its borrower and due date on record
  - A held book is lent only to the person who reserved it (3a)
- Success guarantees: The member takes home at least one of the chosen books and knows when each one is due
- Trigger: The member has finished choosing books

## Main Success Scenario

1. The system [identifies the member](../../subfunction/UC-005-identify-the-member.md).
2. The member presents the books to borrow.
3. The system confirms that every book can be lent and shows when each one is due.
4. The member decides to borrow them.
5. The system records the loan and gives the member a note of the due dates.

## Extensions

1a. The member could not be identified:
  1a1. The system says that nothing can be lent and that the member can register at the desk. The use case fails.

2a. The number of books exceeds the limit:
  2a1. The system shows the limit and the books already on loan.
  2a2. The member puts books back until the rest fit within the limit. Continue at step 3.
  2a2a. The member returns books already on loan instead:
    2a2a1. The librarian [takes back the books](./UC-004-take-back-books.md). Return to step 2.
  2a2b. The member is already at the limit and cannot borrow any:
    2a2b1. The system says that nothing was lent. The use case fails.

3a. One of the books is on hold for someone else:
  3a1. The system says that the book cannot be lent, and shows the member's place in line if it is reserved now.
  3a2. The member leaves the book out. Return to step 3.
  3a2a. The member wants to reserve that book:
    3a2a1. The member [reserves the book](../../reservation/user-goal/UC-003-reserve-a-book.md). Return to 3a2.
  3a2b. No books are left to borrow:
    3a2b1. The system says that nothing was lent. The use case fails.

3b. The member has an overdue book:
  3b1. The system shows the overdue book and says that nothing can be borrowed until it is returned.
  3b2. The member hands over the book. The librarian [takes it back](./UC-004-take-back-books.md). Return to step 3.
  3b2a. The member did not bring the book:
    3b2a1. The system says that nothing was lent. The use case fails.

5a. Some of the books could not be recorded:
  5a1. The system shows those books to the member and the librarian.
  5a2. The librarian keeps those books. The member takes the recorded ones home. The use case succeeds.
  5a2a. None of the books could be recorded:
    5a2a1. The librarian keeps all of the books. The use case fails.

*a. The member gives up partway:
  *a1. The system ends without lending anything. The use case fails.

## Related information

- Secondary actors: Librarian
- Parent use case: [UC-001](../../summary/UC-001-read-a-book.md) step 2
- Rules: Limits and due dates follow the [lending rules](../lending-rules.md)
- Open issues:
  - Should one person be able to borrow for the whole family?
