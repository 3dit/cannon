(function () {
    function _changeVisibility(parent, visible, recursively) {
        parent.visible = visible;
        if (!parent.children) return;
        if (recursively) {
            for (var i = 0, il = parent.children.length; i < il; i++) {
                var c = parent.children[i];
                _changeVisibility(c, visible, recursively);
            }
        }
    };
    _utils = {
        changeVisibility: function (parent, visible, recursively) {
            _changeVisibility(parent, visible, recursively);
        }
    }
})();