class Assignment { //First class "Asignment"
  #grade; // private grade value

  constructor(assignmentName, status = "released") {
    this.assignmentName = assignmentName;
    this.status = status;
    this.#grade = null;
  }

  // Sets grade and updates status to pass/fail
  setGrade(grade) {
    this.#grade = grade;
    this.status = grade > 50 ? "pass" : "fail";
  }

  // Returns grade (read-only)
  getGrade() {
    return this.#grade;
  }
}

class Observer {
  // Prints notifications for assignment updates
  notify(studentName, assignmentName, message) {
    if (assignmentName) {
      console.log(`Observer → ${studentName}, ${assignmentName} ${message}`);
    } else {
      console.log(`Observer → ${studentName} ${message}`);
    }
  }
}

class Student { //2nd class "Student"
  constructor(fullName, email, observer) {
    this.fullName = fullName;
    this.email = email;
    this.assignmentStatuses = []; // list of Assignment objects
    this.overallGrade = null;
    this.observer = observer;
    this._workTimers = {}; // tracks async timers for startWorking()
  }

  setFullName(name) {
    this.fullName = name;
  }

  setEmail(email) {
    this.email = email;
  }

  // Finds assignment object by name
  _findAssignment(name) {
    return this.assignmentStatuses.find(a => a.assignmentName === name);
  }

  // Creates a new assignment and stores it
  _createAssignment(name, status = "released") {
    const a = new Assignment(name, status);
    this.assignmentStatuses.push(a);
    return a;
  }

  // Creates assignment or updates grade when provided
  updateAssignmentStatus(name, grade) {
    let a = this._findAssignment(name);

    if (!a) {
      a = this._createAssignment(name, "released");
      if (this.observer)
        this.observer.notify(this.fullName, name, "has been released.");
    } else if (grade !== undefined) {
      a.setGrade(grade);

      // Notify pass/fail
      if (this.observer) {
        if (a.status === "pass") {
          this.observer.notify(this.fullName, name, `has passed ${name}`);
        } else {
          this.observer.notify(this.fullName, name, `has failed ${name}`);
        }
      }
      this.getGrade();
    }
  }

  // Returns Pass/Fail or not assigned
  getAssignmentStatus(name) {
    const a = this._findAssignment(name);
    if (!a) return "Hasn't been assigned";
    if (a.status === "pass") return "Pass";
    if (a.status === "fail") return "Fail";
    return a.status;
  }

  // Computes average of graded assignments
  getGrade() {
    const graded = this.assignmentStatuses.filter(a => a.getGrade() !== null);
    if (graded.length === 0) return null;
    const avg = graded.reduce((sum, a) => sum + a.getGrade(), 0) / graded.length;
    this.overallGrade = avg;
    return avg;
  }

  // Sets status to working and submits after 500ms (unless reminder triggers early)
  startWorking(name) {
    let a = this._findAssignment(name);
    if (!a) a = this._createAssignment(name, "working");
    else a.status = "working";

    if (this.observer)
      this.observer.notify(this.fullName, name, `is working on ${name}.`);

    // Cancel any previous timer
    if (this._workTimers[name]) clearTimeout(this._workTimers[name]);

    // Submit after 500ms
    this._workTimers[name] = setTimeout(() => {
      this.submitAssignment(name);
    }, 500);
  }

  // Submits assignment and grades after 500ms
  submitAssignment(name) {
    let a = this._findAssignment(name);

    // Prevent duplicate submissions
    if (a && ["submitted", "pass", "fail"].includes(a.status)) return;

    if (!a) a = this._createAssignment(name, "submitted");
    else a.status = "submitted";

    // Cancel working timer
    if (this._workTimers[name]) {
      clearTimeout(this._workTimers[name]);
      delete this._workTimers[name];
    }

    if (this.observer)
      this.observer.notify(this.fullName, name, `has submitted ${name}.`);

    // Apply random grade after delay
    setTimeout(() => {
      const grade = Math.floor(Math.random() * 101);
      a.setGrade(grade);

      if (this.observer) {
        if (a.status === "pass") {
          this.observer.notify(this.fullName, name, `has passed ${name}`);
        } else {
          this.observer.notify(this.fullName, name, `has failed ${name}`);
        }
      }

      this.getGrade();
    }, 500);
  }

  // Triggered by ClassList reminders; forces submission
  receiveReminder(name) {
    let a = this._findAssignment(name);

    if (!a) {
      a = this._createAssignment(name, "final reminder");
    } else {
      // Ignore if already finished
      if (["submitted", "pass", "fail"].includes(a.status)) return;
      a.status = "final reminder";
    }

    if (this.observer)
      this.observer.notify(this.fullName, name, "final reminder.");

    this.submitAssignment(name);
  }
}

class ClassList { //Final class called "ClassList"
  constructor(observer) {
    this.students = [];
    this.observer = observer;
  }

  // Adds student and prints confirmation
  addStudent(student) {
    this.students.push(student);
    console.log(`${student.fullName} has been added to the classlist.`);
  }

  removeStudent(name) {
    const index = this.students.findIndex(s => s.fullName === name);
    if (index !== -1) this.students.splice(index, 1);
  }

  findStudentByName(name) {
    return this.students.find(s => s.fullName === name) || null;
  }

  // Finds students who haven't finished a specific assignment
  findOutstandingAssignments(name) {
    const result = [];

    if (name) {
      this.students.forEach(student => {
        const a = student.assignmentStatuses.find(a => a.assignmentName === name);
        if (!a || !["submitted", "pass", "fail"].includes(a.status))
          result.push(student.fullName);
      });
    } else {
      // If no assignment name, return students with any "released" assignment
      this.students.forEach(student => {
        const released = student.assignmentStatuses.some(a => a.status === "released");
        if (released) result.push(student.fullName);
      });
    }

    return result;
  }

  // Releases assignments concurrently
  releaseAssignmentsParallel(names) {
    const tasks = names.map(name =>
      Promise.resolve().then(() => {
        this.students.forEach(s => s.updateAssignmentStatus(name));
      })
    );
    return Promise.all(tasks);
  }

  // Sends reminders to all students who haven't completed assignment
  sendReminder(name) {
    this.students.forEach(student => {
      const a = student.assignmentStatuses.find(a => a.assignmentName === name);
      if (!a || !["submitted", "pass", "fail"].includes(a.status)) {
        student.receiveReminder(name);
      }
    });
  }
}
