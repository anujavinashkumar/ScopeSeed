import unittest
from unittest.mock import patch

from server.phone_numbers import (
    InvalidIndianPhoneNumber,
    PhoneNumberDependencyUnavailable,
    normalize_indian_phone_number,
)


class IndianPhoneNumberTests(unittest.TestCase):
    def test_missing_dependency_is_reported_only_when_normalizing(self):
        with patch(
            "builtins.__import__",
            side_effect=ModuleNotFoundError("No module named 'phonenumbers'"),
        ):
            with self.assertRaises(PhoneNumberDependencyUnavailable):
                normalize_indian_phone_number("9876543210")

    def test_normalizes_national_and_international_indian_numbers(self):
        self.assertEqual(
            normalize_indian_phone_number("9876543210"),
            "+919876543210",
        )
        self.assertEqual(
            normalize_indian_phone_number("+91 98765 43210"),
            "+919876543210",
        )

    def test_rejects_invalid_and_non_indian_numbers(self):
        for value in ("12345", "+1 415 555 2671", "+91 11 2345 6789", ""):
            with self.subTest(value=value):
                with self.assertRaises(InvalidIndianPhoneNumber):
                    normalize_indian_phone_number(value)


if __name__ == "__main__":
    unittest.main()
