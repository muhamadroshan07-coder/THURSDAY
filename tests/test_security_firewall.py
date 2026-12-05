import unittest

from backend.security import MAX_API_BODY_BYTES, ROUTE_LIMITS, _SlidingWindow


class SlidingWindowFirewallTests(unittest.TestCase):
    def test_chat_route_has_tighter_limit_than_general_api(self):
        self.assertEqual(ROUTE_LIMITS["/api/chat"], (12, 60))
        self.assertLess(ROUTE_LIMITS["/api/chat"][0], 120)

    def test_request_body_cap_is_one_megabyte(self):
        self.assertEqual(MAX_API_BODY_BYTES, 1024 * 1024)

    def test_sliding_window_blocks_after_limit(self):
        limiter = _SlidingWindow()
        key = ("192.0.2.10", "/api/chat")
        self.assertEqual(limiter.allow(key, 2, 60), (True, 0))
        self.assertEqual(limiter.allow(key, 2, 60), (True, 0))
        allowed, retry_after = limiter.allow(key, 2, 60)
        self.assertFalse(allowed)
        self.assertGreaterEqual(retry_after, 1)

    def test_client_key_storage_is_bounded(self):
        limiter = _SlidingWindow(max_keys=64)
        for index in range(120):
            limiter.allow(("192.0.2." + str(index % 250), "/api/chat"), 3, 60)
        self.assertLessEqual(len(limiter._events), 64)


if __name__ == "__main__":
    unittest.main()
