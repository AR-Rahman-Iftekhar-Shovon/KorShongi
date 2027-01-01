class InvalidData(Exception):
    """The data cannot be saved. `field` points at the form input, e.g. 'contacts.1.phone'."""

    def __init__(self, code: str, field: str):
        super().__init__(code)
        self.code = code
        self.field = field
