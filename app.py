import sqlite3
from flask import Flask, jsonify, request, render_template, g
from database import ExpenseDatabase

app = Flask(__name__)

def get_db():
    if 'db' not in g:
        # Instantiate SQLite DB manager
        g.db = ExpenseDatabase()
    return g.db

@app.teardown_appcontext
def teardown_db(exception):
    db = g.pop('db', None)
    if db is not None:
        db.close()

@app.route('/')
def index():
    """Serve the dashboard page"""
    return render_template('index.html')

@app.route('/api/expenses', methods=['GET'])
def get_expenses():
    """Retrieve all expenses"""
    db = get_db()
    expenses = db.get_all_expenses()
    expense_list = []
    for exp in expenses:
        expense_list.append({
            'id': exp[0],
            'category': exp[1],
            'amount': exp[2],
            'description': exp[3],
            'date': exp[4]
        })
    return jsonify(expense_list)

@app.route('/api/expenses', methods=['POST'])
def add_expense():
    """Add a new expense"""
    data = request.get_json()
    if not data:
        return jsonify({'error': 'No data provided'}), 400
    
    category = data.get('category')
    amount_str = data.get('amount')
    description = data.get('description', '')
    
    if not category:
        return jsonify({'error': 'Category is required'}), 400
        
    try:
        amount = float(amount_str)
        if amount <= 0:
            return jsonify({'error': 'Amount must be positive'}), 400
    except (TypeError, ValueError):
        return jsonify({'error': 'Amount must be a valid positive number'}), 400
        
    db = get_db()
    expense_id = db.add_expense(category, amount, description)
    return jsonify({
        'message': 'Expense added successfully',
        'id': expense_id
    }), 201

@app.route('/api/expenses/<int:expense_id>', methods=['DELETE'])
def delete_expense(expense_id):
    """Delete an expense by ID"""
    db = get_db()
    db.delete_expense(expense_id)
    return jsonify({'message': 'Expense deleted successfully'})

@app.route('/api/summary', methods=['GET'])
def get_summary():
    """Get category-wise totals and overall total"""
    db = get_db()
    category_totals = db.get_expenses_by_category()
    summary_list = []
    total = 0.0
    for cat, amt in category_totals:
        summary_list.append({
            'category': cat,
            'amount': amt
        })
        total += amt
    return jsonify({
        'total': total,
        'summary': summary_list
    })

@app.route('/api/reset', methods=['POST'])
def reset_database():
    """Clear all expenses from the database"""
    db = get_db()
    cursor = db.conn.cursor()
    cursor.execute('DELETE FROM expenses')
    db.conn.commit()
    return jsonify({'message': 'All expenses deleted successfully'})

if __name__ == '__main__':
    # Start the server on port 5000
    app.run(debug=True, port=5000)
