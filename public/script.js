document.addEventListener('DOMContentLoaded', () => {
    const fieldsContainer = document.getElementById('fieldsContainer');
    const addFieldBtn = document.getElementById('addFieldBtn');
    const deForm = document.getElementById('deForm');
    const submitBtn = document.getElementById('submitBtn');
    const btnText = document.getElementById('btnText');
    const spinner = document.getElementById('spinner');
    const notification = document.getElementById('notification');

    let fieldCount = 0;

    function createFieldRow() {
        fieldCount++;
        const row = document.createElement('div');
        row.className = 'field-row';
        row.id = `fieldRow-${fieldCount}`;

        row.innerHTML = `
            <div class="form-group">
                <label>Name</label>
                <input type="text" class="f-name" placeholder="e.g. SubscriberKey" required>
            </div>
            <div class="form-group">
                <label>Type</label>
                <select class="f-type">
                    <option value="Text">Text</option>
                    <option value="Number">Number</option>
                    <option value="Date">Date</option>
                    <option value="Boolean">Boolean</option>
                    <option value="EmailAddress">EmailAddress</option>
                    <option value="Decimal">Decimal</option>
                </select>
            </div>
            <div class="form-group">
                <label>Length</label>
                <input type="number" class="f-length" value="254" min="1">
            </div>
            <div class="form-group checkbox-group">
                <input type="checkbox" class="f-pk">
                <label>Primary Key</label>
            </div>
            <div class="form-group checkbox-group">
                <input type="checkbox" class="f-req">
                <label>Required</label>
            </div>
            <div class="form-group">
                <button type="button" class="btn-icon remove-field" aria-label="Remove Field">
                    <svg width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
                        <path stroke-linecap="round" stroke-linejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"></path>
                    </svg>
                </button>
            </div>
        `;

        const typeSelect = row.querySelector('.f-type');
        const lengthInput = row.querySelector('.f-length');
        const pkCheckbox = row.querySelector('.f-pk');
        const reqCheckbox = row.querySelector('.f-req');

        typeSelect.addEventListener('change', (e) => {
            if(e.target.value !== 'Text') {
                lengthInput.value = '';
                lengthInput.disabled = true;
            } else {
                lengthInput.disabled = false;
                lengthInput.value = '254';
            }
        });

        pkCheckbox.addEventListener('change', (e) => {
            if(e.target.checked) {
                reqCheckbox.checked = true;
                reqCheckbox.disabled = true;
            } else {
                reqCheckbox.disabled = false;
            }
        });

        row.querySelector('.remove-field').addEventListener('click', () => {
            row.remove();
        });

        fieldsContainer.appendChild(row);
    }

    // Initialize with one field
    createFieldRow();

    addFieldBtn.addEventListener('click', createFieldRow);

    deForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        
        notification.className = 'notification hidden';
        btnText.textContent = 'Creating...';
        spinner.classList.remove('hidden');
        submitBtn.disabled = true;

        const payload = {
            deName: document.getElementById('deName').value,
            deCustomerKey: document.getElementById('deCustomerKey').value,
            isSendable: document.getElementById('isSendable').checked,
            fields: []
        };

        const fieldRows = document.querySelectorAll('.field-row');
        if (fieldRows.length === 0) {
            showNotification('Please add at least one field.', 'error');
            resetButton();
            return;
        }

        fieldRows.forEach(row => {
            payload.fields.push({
                name: row.querySelector('.f-name').value,
                fieldType: row.querySelector('.f-type').value,
                maxLength: row.querySelector('.f-length').value,
                isPrimaryKey: row.querySelector('.f-pk').checked,
                isRequired: row.querySelector('.f-req').checked || row.querySelector('.f-pk').checked
            });
        });

        try {
            const response = await fetch('/api/create-de', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });

            const data = await response.json();

            if (response.ok) {
                showNotification('Data Extension created successfully!', 'success');
                deForm.reset();
                fieldsContainer.innerHTML = '';
                createFieldRow(); // reset fields
            } else {
                showNotification(`Error: ${data.error} <br> <small>${data.details || ''}</small>`, 'error');
            }
        } catch (error) {
            showNotification('Network error occurred.', 'error');
        } finally {
            resetButton();
        }
    });

    function showNotification(message, type) {
        notification.innerHTML = message;
        notification.className = `notification ${type}`;
    }

    function resetButton() {
        btnText.textContent = 'Create Data Extension';
        spinner.classList.add('hidden');
        submitBtn.disabled = false;
    }
});
