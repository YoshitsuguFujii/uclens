# UC-004: Take back books

- Scope: Komorebi Library lending system
- Level: User goal
- Primary actor: Librarian
- Stakeholders and interests:
  - Librarian: knows where each returned book goes
  - Member: the return is on record, so no reminder follows
  - People waiting for a reserved book: the book reaches them as soon as it is back
- Minimal guarantees: Only books the librarian has received are recorded as returned
- Success guarantees: The loans of the received books have ended, and the librarian knows where each book goes next
- Trigger: A member brings books back

## Main Success Scenario

1. The librarian presents a book that was handed in.
2. The system ends the loan and records the date of return.
3. The system shows the librarian which shelf the book belongs on.
4. The librarian puts the book back on the shelf.

## Extensions

1a. There is no record of the book being on loan:
  1a1. The system says that there is no record. Continue at step 3.

2a. The book is damaged:
  2a1. The librarian describes the damage.
  2a2. The system records the return and the damage, and stops lending the book. The use case succeeds.

3a. Someone is waiting for the book:
  3a1. The system tells the librarian to hold it for the next person.
  3a2. The librarian puts the book on the hold shelf.
  3a3. The system asks the notification service to tell the next person that the book is ready. The use case succeeds.
  3a3a. The notification service does not accept the request:
    3a3a1. The system lists the person for the librarian to call. The use case succeeds.

## Related information

- Secondary actors: Member, Notification service
- Parent use case: [UC-001](../summary/UC-001-read-a-book.md) step 4
- Related use cases: A held book is handed over in [UC-002 Borrow books](./UC-002-borrow-books.md)
