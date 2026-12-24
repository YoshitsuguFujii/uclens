# UC-001: Borrow a book and finish reading it

- Scope: Komorebi Library lending system
- Level: Summary
- Primary actor: Member
- Brief: A member borrows a book from the library, reads it, and brings it back. If the book is out, the member reserves it and waits for a turn. The system keeps track of who has which book until when, and passes each book on to the next person waiting.
- Trigger: The member thinks of a book to read

## Main Success Scenario

1. The member looks for a book. If it is out, the member [reserves it](../reservation/user-goal/UC-003-reserve-a-book.md).
2. The member [borrows the book](../lending/user-goal/UC-002-borrow-books.md).
3. The member reads the book, and asks for a renewal if it will not be finished by the due date.
4. The member brings the book back. The librarian [takes it back](../lending/user-goal/UC-004-take-back-books.md).
5. The member repeats steps 1–4 for as long as there are books to read.

## Related information

- Secondary actors: Librarian
- Rules: [Lending rules](../lending/lending-rules.md)
