class TodoStorage {
            static STORAGE_KEY = 'todoApp_todos';
            
            static save(todos) {
                try {
                    localStorage.setItem(this.STORAGE_KEY, JSON.stringify(todos));
                } catch (error) {
                    console.error('Failed to save todos to localStorage:', error);
                }
            }
            
            static load() {
                try {
                    const stored = localStorage.getItem(this.STORAGE_KEY);
                    return stored ? JSON.parse(stored) : [];
                } catch (error) {
                    console.error('Failed to load todos from localStorage:', error);
                    return [];
                }
            }
            
            static clear() {
                try {
                    localStorage.removeItem(this.STORAGE_KEY);
                } catch (error) {
                    console.error('Failed to clear todos from localStorage:', error);
                }
            }
}
        
class Todo {
            constructor(title, id = null) {
                this.id = id || this.generateUUID();
                this.title = title;
                this.completed = false;
                this.createdAt = new Date().toISOString();
                this.updatedAt = new Date().toISOString();
            }
            
            generateUUID() {
                return ([1e7]+-1e3+-4e3+-8e3+-1e11).replace(/[018]/g, c =>
                    (c ^ crypto.getRandomValues(new Uint8Array(1))[0] & 15 >> c / 4).toString(16)
                );
            }
            
            toggle() {
                this.completed = !this.completed;
                this.updatedAt = new Date().toISOString();
            }
            
            updateTitle(newTitle) {
                this.title = newTitle.trim();
                this.updatedAt = new Date().toISOString();
            }
            
            toJSON() {
                return {
                    id: this.id,
                    title: this.title,
                    completed: this.completed,
                    createdAt: this.createdAt,
                    updatedAt: this.updatedAt
                };
            }
            
            static fromJSON(data) {
                const todo = new Todo(data.title, data.id);
                todo.completed = data.completed;
                todo.createdAt = data.createdAt;
                todo.updatedAt = data.updatedAt || data.createdAt;
                return todo;
            }
}
        
class TodoApp {
            constructor() {
                this.todos = [];
                this.currentFilter = 'all';
                this.editingId = null;
                
                this.initializeElements();
                this.loadTodos();
                this.bindEvents();
                this.render();
                console.log('TodoApp initialized with', this, 'todos.');
            }
            
            initializeElements() {
                this.todoInput = document.querySelector('.todo-input');
                this.addBtn = document.querySelector('.add-btn');
                this.todoList = document.getElementById('todoList');
                this.emptyState = document.getElementById('emptyState');
                this.filterBtns = document.querySelectorAll('.filter-btn');
                this.clearCompletedBtn = document.getElementById('clearCompletedBtn');
                
                // Stats elements
                this.totalCount = document.getElementById('totalCount');
                this.activeCount = document.getElementById('activeCount');
                this.completedCount = document.getElementById('completedCount');
            }
            
            bindEvents() {
                // Add todo
                this.addBtn.addEventListener('click', () => this.handleAddTodo());
                this.todoInput.addEventListener('keypress', (e) => {
                    if (e.key === 'Enter') this.handleAddTodo();
                });
                
                // Filter todos
                this.filterBtns.forEach(btn => {
                    btn.addEventListener('click', (e) => this.handleFilterChange(e));
                });
                
                // Clear completed
                this.clearCompletedBtn.addEventListener('click', () => this.clearCompleted());
                
                // Todo list event delegation
                this.todoList.addEventListener('click', (e) => this.handleTodoListClick(e));
                this.todoList.addEventListener('keypress', (e) => this.handleTodoListKeypress(e));
            }
            
            loadTodos() {
                const storedTodos = TodoStorage.load();
                this.todos = storedTodos.map(data => Todo.fromJSON(data));
            }
            
            saveTodos() {
                TodoStorage.save(this.todos.map(todo => todo.toJSON()));
            }
            
            handleAddTodo() {
                const title = this.todoInput.value.trim();
                if (!title) return;
                
                if (this.editingId) {
                    this.updateTodo(this.editingId, title);
                    this.exitEditMode();
                } else {
                    this.addTodo(title);
                }
                
                this.todoInput.value = '';
            }
            
            addTodo(title) {
                const todo = new Todo(title);
                this.todos.push(todo);
                this.saveTodos();
                this.createTodoElement(todo);
                this.updateStats();
                this.updateEmptyState();
                this.updateClearButton();
            }
            
            updateTodo(id, newTitle) {
                const todo = this.todos.find(t => t.id === id);
                if (!todo) return;
                
                todo.updateTitle(newTitle);
                this.saveTodos();
                
                // Update DOM
                const todoElement = document.querySelector(`[data-id="${id}"]`);
                const textElement = todoElement.querySelector('.todo-text');
                textElement.textContent = todo.title;
            }
            
            toggleTodo(id) {
                const todo = this.todos.find(t => t.id === id);
                if (!todo) return;
                
                todo.toggle();
                this.saveTodos();
                
                // Update DOM
                const todoElement = document.querySelector(`[data-id="${id}"]`);
                const checkbox = todoElement.querySelector('.checkbox');
                const textElement = todoElement.querySelector('.todo-text');
                
                if (todo.completed) {
                    todoElement.classList.add('completed');
                    checkbox.classList.add('completed');
                    textElement.classList.add('completed');
                } else {
                    todoElement.classList.remove('completed');
                    checkbox.classList.remove('completed');
                    textElement.classList.remove('completed');
                }
                
                this.updateStats();
                this.updateClearButton();
                
                // Hide/show based on current filter
                this.updateTodoVisibility(todoElement, todo);
            }
            
            deleteTodo(id) {
                
                const todoElement = document.querySelector(`[data-id="${id}"]`);
                
                // Animate removal
                todoElement.classList.add('removing');
                
                setTimeout(() => {
                    this.todos = this.todos.filter(t => t.id !== id);
                    this.saveTodos();
                    todoElement.remove();
                    this.updateStats();
                    this.updateEmptyState();
                    this.updateClearButton();
                }, 300);
            }
            
            editTodo(id) {
                const todo = this.todos.find(t => t.id === id);
                if (!todo) return;
                
                this.exitEditMode(); // Exit any existing edit mode
                
                const todoElement = document.querySelector(`[data-id="${id}"]`);
                const textElement = todoElement.querySelector('.todo-text');
                const editInput = todoElement.querySelector('.edit-input');
                const actions = todoElement.querySelector('.actions');
                
                // Enter edit mode
                textElement.classList.add('editing');
                editInput.classList.add('active');
                editInput.value = todo.title;
                editInput.focus();
                
                // Update action buttons
                actions.innerHTML = `
                    <button class="btn save-btn" data-action="save" data-id="${id}">Save</button>
                    <button class="btn cancel-btn" data-action="cancel" data-id="${id}">Cancel</button>
                `;
                
                this.editingId = id;
                this.addBtn.textContent = 'Update Todo';
                this.todoInput.value = todo.title;
            }
            
            saveEdit(id) {
                const todoElement = document.querySelector(`[data-id="${id}"]`);
                const editInput = todoElement.querySelector('.edit-input');
                const newTitle = editInput.value.trim();
                
                if (!newTitle) return;
                
                this.updateTodo(id, newTitle);
                this.exitEditMode();
            }
            
            cancelEdit() {
                this.exitEditMode();
            }
            
            exitEditMode() {
                if (!this.editingId) return;
                
                const todoElement = document.querySelector(`[data-id="${this.editingId}"]`);
                if (todoElement) {
                    const textElement = todoElement.querySelector('.todo-text');
                    const editInput = todoElement.querySelector('.edit-input');
                    const todo = this.todos.find(t => t.id === this.editingId);
                    
                    // Exit edit mode
                    textElement.classList.remove('editing');
                    editInput.classList.remove('active');
                    
                    // Restore action buttons
                    this.updateActionButtons(todoElement, this.editingId);
                }
                
                this.editingId = null;
                this.addBtn.textContent = 'Add Todo';
                this.todoInput.value = '';
            }
            
            clearCompleted() {
                if (!confirm('Are you sure you want to clear all completed todos?')) return;
                
                const completedTodos = this.todos.filter(todo => todo.completed);
                
                // Animate removal of completed todos
                completedTodos.forEach(todo => {
                    const todoElement = document.querySelector(`[data-id="${todo.id}"]`);
                    if (todoElement) {
                        todoElement.classList.add('removing');
                    }
                });
                
                setTimeout(() => {
                    this.todos = this.todos.filter(todo => !todo.completed);
                    this.saveTodos();
                    
                    // Remove elements from DOM
                    completedTodos.forEach(todo => {
                        const todoElement = document.querySelector(`[data-id="${todo.id}"]`);
                        if (todoElement) {
                            todoElement.remove();
                        }
                    });
                    
                    this.updateStats();
                    this.updateEmptyState();
                    this.updateClearButton();
                }, 300);
            }
            
            handleFilterChange(e) {
                const filter = e.target.dataset.filter;
                this.currentFilter = filter;
                
                // Update active filter button
                this.filterBtns.forEach(btn => btn.classList.remove('active'));
                e.target.classList.add('active');
                
                // Update todo visibility
                this.updateAllTodoVisibility();
            }
            
            handleTodoListClick(e) {
                const action = e.target.dataset.action;
                const id = e.target.dataset.id;
                
                if (!id) return;
                
                switch (action) {
                    case 'toggle':
                        this.toggleTodo(id);
                        break;
                    case 'edit':
                        this.editTodo(id);
                        break;
                    case 'delete':
                        this.deleteTodo(id);
                        break;
                    case 'save':
                        this.saveEdit(id);
                        break;
                    case 'cancel':
                        this.cancelEdit();
                        break;
                }
            }
            
            handleTodoListKeypress(e) {
                if (e.key === 'Enter' && e.target.classList.contains('edit-input')) {
                    const id = e.target.closest('[data-id]').dataset.id;
                    this.saveEdit(id);
                }
            }
            
            createTodoElement(todo) {
                const todoElement = document.createElement('div');
                todoElement.className = `todo-item ${todo.completed ? 'completed' : ''}`;
                todoElement.dataset.id = todo.id;
                
                todoElement.innerHTML = `
                    <div class="checkbox ${todo.completed ? 'completed' : ''}" data-action="toggle" data-id="${todo.id}"></div>
                    <span class="todo-text ${todo.completed ? 'completed' : ''}">${this.escapeHtml(todo.title)}</span>
                    <input type="text" class="edit-input" value="${this.escapeHtml(todo.title)}">
                    <div class="actions">
                        <button class="btn edit-btn" data-action="edit" data-id="${todo.id}">Edit</button>
                        <button class="btn delete-btn" data-action="delete" data-id="${todo.id}">Delete</button>
                    </div>
                `;
                
                this.todoList.appendChild(todoElement);
                this.updateTodoVisibility(todoElement, todo);
            }
            
            updateActionButtons(todoElement, id) {
                const actions = todoElement.querySelector('.actions');
                actions.innerHTML = `
                    <button class="btn edit-btn" data-action="edit" data-id="${id}">Edit</button>
                    <button class="btn delete-btn" data-action="delete" data-id="${id}">Delete</button>
                `;
            }
            
            updateTodoVisibility(todoElement, todo) {
                let shouldShow = false;
                
                switch (this.currentFilter) {
                    case 'all':
                        shouldShow = true;
                        break;
                    case 'active':
                        shouldShow = !todo.completed;
                        break;
                    case 'completed':
                        shouldShow = todo.completed;
                        break;
                }
                
                todoElement.style.display = shouldShow ? 'flex' : 'none';
            }
            
            updateAllTodoVisibility() {
                this.todos.forEach(todo => {
                    const todoElement = document.querySelector(`[data-id="${todo.id}"]`);
                    if (todoElement) {
                        this.updateTodoVisibility(todoElement, todo);
                    }
                });
                
                this.updateEmptyState();
            }
            
            updateStats() {
                const total = this.todos.length;
                const completed = this.todos.filter(todo => todo.completed).length;
                const active = total - completed;
                
                this.totalCount.textContent = total;
                this.activeCount.textContent = active;
                this.completedCount.textContent = completed;
            }
            
            updateEmptyState() {
                const visibleTodos = this.getFilteredTodos();
                const hasVisibleTodos = visibleTodos.length > 0;
                
                if (hasVisibleTodos) {
                    this.emptyState.style.display = 'none';
                } else {
                    this.emptyState.style.display = 'block';
                    const message = this.todos.length === 0 ? 
                        'No todos yet. Add one above to get started!' :
                        `No ${this.currentFilter} todos found.`;
                    this.emptyState.querySelector('p').textContent = message;
                }
            }
            
            updateClearButton() {
                const hasCompleted = this.todos.some(todo => todo.completed);
                this.clearCompletedBtn.style.display = hasCompleted ? 'block' : 'none';
            }
            
            getFilteredTodos() {
                switch (this.currentFilter) {
                    case 'active':
                        return this.todos.filter(todo => !todo.completed);
                    case 'completed':
                        return this.todos.filter(todo => todo.completed);
                    default:
                        return this.todos;
                }
            }
            
            render() {
                this.todoList.innerHTML = '';
                
                if (this.todos.length === 0) {
                    this.todoList.appendChild(this.emptyState);
                } else {
                    this.todos.forEach(todo => this.createTodoElement(todo));
                }
                
                this.updateStats();
                this.updateEmptyState();
                this.updateClearButton();
            }
            
            escapeHtml(text) {
                const div = document.createElement('div');
                div.textContent = text;
                return div.innerHTML;
            }
}
        
        // Initialize the application
        document.addEventListener('DOMContentLoaded', () => {
            new TodoApp();
        });


        // getElementById --> get element by id --> returns single element --> faster --> ex:  document.getElementById("todo_Box") --> div
        // getElementsByClassName --> get elements by class name --> returns HTML collection of elements --> faster --> ex: document.getElementsByClassName("todo") --> HTML collection of divs --> [div, div, div]
        // querySelector --> get element by css selector --> returns first matching element --> slower --> ex: document.querySelector("#todo_Box") --> div
        // querySelectorAll --> get all elements by css selector --> returns all matching elements in a node list --> slower --> ex: document.querySelectorAll(".todo") --> node list of divs --> [div, div, div]
        
        // createElement --> create a new element --> ex: document.createElement("div") --> <div></div>
        // setAttribute --> set attribute of an element --> ex: div.setAttribute("class", "todo") --> <div class="todo"></div>
        // appendChild --> append a child element to a parent element --> ex: div.appendChild(p) --> <div><p></p></div>
        // textContent --> set or get the text content of an element --> ex: p.textContent = "Hello" --> <p>Hello</p>
        // innerHTML --> set or get the HTML content of an element --> ex: div.innerHTML = "<p>Hello</p>" --> <div><p>Hello</p></div>
        // style --> set or get the style of an element --> ex: div.style.backgroundColor = "red" --> <div style="background-color: red;"></div>
        // event listeners --> add event listeners to elements --> ex: button.addEventListener("click", addTodo) --> button click event
        
        // DOM traversal --> traverse the DOM tree --> ex: parentNode, childNodes, firstChild, lastChild, nextSibling, previousSibling
        // DOM manipulation --> manipulate the DOM tree --> ex: removeChild, replaceChild, insertBefore
        // DOM events --> handle DOM events --> ex: click, change, input, submit, load, unload, scroll, resize
        
        // localStorage --> store data in the browser --> ex: localStorage.setItem("todos", JSON.stringify(todos)) --> store todos array in local storage
        
        // JSON --> convert data to and from JSON format --> ex: JSON.stringify(todos) --> convert todos array to JSON string
        
        // fetch API --> make network requests --> ex: fetch("https://jsonplaceholder.typicode.com/todos") --> get todos from API
        // async/await --> handle asynchronous code --> ex: async function getTodos() { let
        // let response = await fetch("https://jsonplaceholder.typicode.com/todos"); let todos = await response.json(); }
        // promises --> handle asynchronous code --> ex: fetch("https://jsonplaceholder.typicode.com/todos").then(response => response.json()).then(todos => console.log(todos));
        // error handling --> handle errors in code --> ex: try { let todos = await response.json(); } catch (error) { console.error(error); }
        // debugging --> debug code using console.log() and browser developer tools --> ex: console.log(todos);
        // performance optimization --> optimize code for better performance --> ex: use document fragments to minimize reflows and repaints
        // accessibility --> make web applications accessible to all users --> ex: use semantic HTML elements and ARIA attributes
        // best practices --> follow best practices for writing clean and maintainable code --> ex: use meaningful variable and function names, write modular code, comment code, use version control
        // security --> ensure web applications are secure --> ex: validate user input, use HTTPS, avoid XSS and CSRF attacks