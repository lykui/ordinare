
(function (window, document) {

    'use strict';

    var container;


    function getContainer() {

        if (container) return container;

        container = document.createElement('div');

        container.className = 'sonner-container';

        container.setAttribute('aria-live', 'polite');

        container.setAttribute('aria-relevant', 'additions');

        container.setAttribute('aria-atomic', 'false');

        document.body.appendChild(container);

        return container;
    }


    function showToast(message, type) {

        var toast = document.createElement('div');

        var symbols = {
            success: '✓',
            error: '!',
            warning: '!',
            info: 'i'
        };

        toast.className = 'sonner-toast sonner-' + type;

        toast.setAttribute(
            'role',
            type === 'error' ? 'alert' : 'status'
        );


        var icon = document.createElement('span');

        icon.className = 'sonner-toast-icon';

        icon.textContent = symbols[type] || 'i';


        var text = document.createElement('span');

        text.className = 'sonner-toast-message';

        text.textContent = String(message);


        var close = document.createElement('button');

        close.className = 'sonner-toast-close';

        close.type = 'button';

        close.setAttribute('aria-label', 'Fechar notificação');

        close.textContent = '×';


        toast.append(icon, text, close);

        getContainer().appendChild(toast);


        var timeout = window.setTimeout(dismiss, 4200);


        close.addEventListener('click', dismiss);


        function dismiss() {

            window.clearTimeout(timeout);

            toast.classList.add('sonner-toast-leaving');

            window.setTimeout(function () {

                toast.remove();

            }, 180);

        }

    }


    window.toast = {

        success: function (message) {
            showToast(message, 'success');
        },

        error: function (message) {
            showToast(message, 'error');
        },

        info: function (message) {
            showToast(message, 'info');
        },

        warning: function (message) {
            showToast(message, 'warning');
        }

    };

})(window, document);
